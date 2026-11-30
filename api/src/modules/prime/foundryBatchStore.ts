import { createHash } from 'node:crypto'
import { createFoundryBatch, cancelUnfinished, retryUnfinished, settleBatchItem, type FoundryBatch } from './core/batches.js'
import { sigilImagePrompt } from './core/imagePlan.js'
import { allocatedPlanFor, designPlanFor, designRecord, renderFamilySvg, type DesignAdjustments } from './core/geometryFamilies.js'
import { localFamilyRaster, pngAsSvg, processImageMaster, type AlphaReport } from './core/raster.js'
import { svgHash } from './core/svg.js'
import { proposedCatalog } from './core/proposedCatalog.js'
import { requestSigilPng } from './foundryImage.js'
import { appendAssetVersion, ensureDraftFromCatalog, foundrySettingsView, listFoundrySigils } from './foundryState.js'
import { persistArtworkVersion } from './foundryDurable.js'
import { writePrimeAsset } from './assetStore.js'
import { env } from '../../env.js'

const batches: FoundryBatch[] = []
const rasters = new Map<string, { png: Buffer; report: AlphaReport; width: number; height: number }>()

export function listFoundryBatches() {
  return batches.map((batch) => ({
    ...batch,
    items: batch.items.map((item) => ({ ...item })),
  }))
}

export function submitFoundryBatch(input: {
  idempotencyKey: string
  quantity: number
  mode: 'svg' | 'image'
  codes: string[]
  spendConfirmed: boolean
  liveImageAuthorized: boolean
  estimatedUnitUsd: number | null
  purpose?: 'test' | 'bulk'
  quality?: 'low' | 'medium' | 'high'
}) {
  const result = createFoundryBatch({ batches, ...input })
  if (result.batch && !batches.some((batch) => batch.id === result.batch?.id)) {
    batches.push(result.batch)
  }
  return result
}

export async function runNextFoundryBatchItem(size = 128) {
  const current = batches.find((batch) => batch.status === 'queued' || batch.status === 'running')
  const item = current?.items.find((entry) => entry.status === 'queued')
  if (!current || !item) {
    return null
  }
  if (current.mode === 'image') {
    if (!current.imageAuthorized || current.quality !== 'low') {
      current.status = 'running'
      const next = settleBatchItem(current, item.code, {
        ok: false,
        error: 'Live OpenAI image generation is not executed. Authorization is still required.',
        transparencyOk: false,
      })
      const index = batches.findIndex((batch) => batch.id === current.id)
      batches[index] = next
      return { batch: next, pngKey: null, report: null, error: 'Live OpenAI image generation is not executed. Authorization is still required.', webp: null as null, webpStatus: 'encoder-not-bundled' as const, liveImageCall: false as const }
    }
    return executeAuthorizedImage(current, item.code)
  }
  current.status = 'running'
  item.status = 'running'
  const stored = await storeLocalFamilyVersion(item.code, size)
  const next = settleBatchItem(current, item.code, {
    ok: stored.ok,
    error: stored.error ?? undefined,
    version: stored.version ?? undefined,
    transparencyOk: stored.transparencyOk,
  })
  const index = batches.findIndex((batch) => batch.id === current.id)
  batches[index] = next
  return { batch: next, pngKey: stored.pngKey, report: stored.report, webp: null as null, webpStatus: 'encoder-not-bundled' as const, liveImageCall: false as const, error: stored.error }
}

export function previewLocalFamily(code: string, adjustments?: DesignAdjustments) {
  const concept = proposedCatalog().find((entry) => entry.publicCode === code)
  if (!concept) return null
  const plan = allocatedPlanFor(concept, proposedCatalog(), adjustments)
  return { svg: renderFamilySvg(plan), design: designRecord(plan) }
}

export async function storeLocalFamilyVersion(code: string, size = 1024, adjustments?: DesignAdjustments) {
  const concept = proposedCatalog().find((entry) => entry.publicCode === code)
  ensureDraftFromCatalog(code)
  const plan = concept ? allocatedPlanFor(concept, proposedCatalog(), adjustments) : null
  const raster = plan ? localFamilyRaster(plan, size) : null
  if (!concept || !plan || !raster) {
    return { ok: false, version: null, transparencyOk: false, error: 'This concept has no design plan.', pngKey: null, report: null }
  }
  const processed = processImageMaster(raster.rgba, raster.width, raster.height)
  const svg = renderFamilySvg(plan)
  const hash = svgHash(svg)
  const latest = listFoundrySigils().find((entry) => entry.publicCode === code)?.versions.at(-1)
  if (latest?.hash === hash) {
    return { ok: true, version: latest.version, transparencyOk: latest.transparencyOk !== false, error: null, pngKey: latest.pngKey ?? null, report: processed.report, skipped: true as const }
  }
  const pngKey = `prime-dev/sigils/${code}-v${Date.now().toString(36)}.png`
  rasters.set(pngKey, { png: processed.png, report: processed.report, width: processed.width, height: processed.height })
  const stored = appendAssetVersion({
    publicCode: code,
    svg,
    hash,
    pngKey,
    transparencyOk: processed.report.ok,
    generationSource: 'local_svg',
    design: designRecord(plan),
  })
  if (env.NODE_ENV === 'test') {
    return {
      ok: processed.report.ok,
      version: stored?.version ?? null,
      transparencyOk: processed.report.ok,
      error: processed.report.ok ? null : processed.report.reasons.join(', '),
      pngKey,
      report: processed.report,
    }
  }
  try {
    writePrimeAsset(env.NODE_ENV, pngKey, processed.png)
    await persistArtworkVersion({
      publicCode: concept.publicCode,
      name: concept.name,
      domain: concept.domain,
      category: concept.category,
      description: concept.description,
      assumptionStatement: concept.assumptionStatement,
      primaryKeywords: concept.primaryKeywords,
      synonyms: concept.synonyms,
      version: stored?.version ?? 1,
      svg,
      hash,
      pngKey,
      png: processed.png,
      transparencyOk: processed.report.ok,
      reviewStatus: 'pending',
      generationSource: 'local_svg',
      design: designRecord(plan),
    })
  } catch (error) {
    return {
      ok: false,
      version: stored?.version ?? null,
      transparencyOk: processed.report.ok,
      error: error instanceof Error ? error.message : 'The artwork could not be stored.',
      pngKey,
      report: processed.report,
    }
  }
  return {
    ok: processed.report.ok,
    version: stored?.version ?? null,
    transparencyOk: processed.report.ok,
    error: processed.report.ok ? null : processed.report.reasons.join(', '),
    pngKey,
    report: processed.report,
  }
}

async function executeAuthorizedImage(current: FoundryBatch, code: string) {
  const concept = proposedCatalog().find((entry) => entry.publicCode === code)
  const item = current.items.find((entry) => entry.code === code)
  if (!concept || !item) return null
  current.status = 'running'
  item.status = 'running'
  const generated = await requestSigilPng(sigilImagePrompt({ style: foundrySettingsView().stylePrompt, concept }), 'low')
  if (!generated.ok) {
    const next = settleBatchItem(current, code, { ok: false, error: generated.error, transparencyOk: false })
    const index = batches.findIndex((batch) => batch.id === current.id)
    batches[index] = next
    return { batch: next, pngKey: null, report: null, error: generated.error, webp: null as null, webpStatus: 'encoder-not-bundled' as const, liveImageCall: generated.called }
  }
  ensureDraftFromCatalog(code)
  const processed = processImageMaster(generated.rgba, generated.width, generated.height)
  const pngKey = `prime-dev/sigils/${code}-v${Date.now().toString(36)}.png`
  rasters.set(pngKey, { png: processed.png, report: processed.report, width: processed.width, height: processed.height })
  const plan = designPlanFor(concept)
  const stored = appendAssetVersion({
    publicCode: code,
    svg: pngAsSvg(processed.png, processed.width, processed.height),
    hash: createHash('sha256').update(processed.png).digest('hex'),
    pngKey,
    transparencyOk: processed.report.ok,
    generationSource: 'openai',
    design: {
      primaryFamily: plan.primaryFamily,
      secondaryFamily: plan.secondaryFamily,
      silhouette: plan.silhouette,
      composition: plan.composition,
    },
  })
  try {
    writePrimeAsset(env.NODE_ENV, pngKey, processed.png)
    await persistArtworkVersion({
      publicCode: concept.publicCode,
      name: concept.name,
      domain: concept.domain,
      category: concept.category,
      description: concept.description,
      assumptionStatement: concept.assumptionStatement,
      primaryKeywords: concept.primaryKeywords,
      synonyms: concept.synonyms,
      version: stored?.version ?? 1,
      svg: pngAsSvg(processed.png, processed.width, processed.height),
      hash: createHash('sha256').update(processed.png).digest('hex'),
      pngKey,
      png: processed.png,
      transparencyOk: processed.report.ok,
      reviewStatus: 'pending',
      generationSource: 'openai',
      design: {
        primaryFamily: plan.primaryFamily,
        secondaryFamily: plan.secondaryFamily,
        silhouette: plan.silhouette,
        composition: plan.composition,
      },
    })
  } catch (error) {
    const failed = settleBatchItem(current, code, { ok: false, error: error instanceof Error ? error.message : 'The image could not be stored.', transparencyOk: false })
    const failedIndex = batches.findIndex((batch) => batch.id === current.id)
    batches[failedIndex] = failed
    return { batch: failed, pngKey, report: processed.report, error: error instanceof Error ? error.message : 'The image could not be stored.', webp: null as null, webpStatus: 'encoder-not-bundled' as const, liveImageCall: true as const }
  }
  const next = settleBatchItem(current, code, {
    ok: processed.report.ok,
    error: processed.report.ok ? undefined : processed.report.reasons.join(', '),
    version: stored?.version,
    transparencyOk: processed.report.ok,
  })
  const index = batches.findIndex((batch) => batch.id === current.id)
  batches[index] = next
  return {
    batch: next,
    pngKey,
    report: processed.report,
    error: processed.report.ok ? null : processed.report.reasons.join(', '),
    webp: null as null,
    webpStatus: 'encoder-not-bundled' as const,
    liveImageCall: true as const,
  }
}

export function cancelFoundryBatch(id: string) {
  const index = batches.findIndex((batch) => batch.id === id)
  const current = batches[index]
  if (!current) {
    return null
  }
  batches[index] = cancelUnfinished(current)
  return batches[index]
}

export function retryFoundryBatch(id: string) {
  const index = batches.findIndex((batch) => batch.id === id)
  const current = batches[index]
  if (!current) {
    return null
  }
  batches[index] = retryUnfinished(current)
  return batches[index]
}

export function readFoundryRaster(pngKey: string) {
  return rasters.get(pngKey) ?? null
}
