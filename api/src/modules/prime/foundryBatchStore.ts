import { renderPilotSigil } from './core/catalog.js'
import { createFoundryBatch, cancelUnfinished, retryUnfinished, settleBatchItem, type FoundryBatch } from './core/batches.js'
import { inspectAlpha, localSvgRaster } from './core/raster.js'
import type { SigilDomain } from './core/svg.js'
import { appendAssetVersion, ensureDraftFromCatalog } from './foundryState.js'
import { proposedCatalog } from './core/proposedCatalog.js'

const batches: FoundryBatch[] = []
const rasters = new Map<string, { png: Buffer; report: ReturnType<typeof inspectAlpha> }>()

function domainFor(code: string): SigilDomain {
  return proposedCatalog().find((entry) => entry.publicCode === code)?.domain ?? 'mental'
}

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
}) {
  const result = createFoundryBatch({ batches, ...input })
  if (result.batch && !batches.some((batch) => batch.id === result.batch?.id)) {
    batches.push(result.batch)
  }
  return result
}

export function runNextFoundryBatchItem(size = 128) {
  const current = batches.find((batch) => batch.status === 'queued' || batch.status === 'running')
  const item = current?.items.find((entry) => entry.status === 'queued')
  if (!current || !item || current.mode !== 'svg') {
    return null
  }
  ensureDraftFromCatalog(item.code)
  current.status = 'running'
  item.status = 'running'
  const raster = localSvgRaster(item.code, domainFor(item.code), size)
  const report = inspectAlpha(raster.rgba, raster.width, raster.height)
  const pngKey = `prime-dev/sigils/${item.code}.png`
  rasters.set(pngKey, { png: raster.png, report })
  const rendered = renderPilotSigil({
    publicCode: item.code,
    name: item.code,
    domain: domainFor(item.code),
    category: 'batch',
    description: 'Local SVG raster for review.',
    assumptionStatement: 'I am established in this assumption.',
    primaryKeywords: ['assumption'],
    secondaryKeywords: [],
    semanticTags: [],
    synonyms: [],
    relatedCodes: [],
    status: 'draft',
  })
  const stored = appendAssetVersion({
    publicCode: item.code,
    svg: rendered.svg,
    hash: rendered.hash,
    pngKey,
    transparencyOk: report.ok,
  })
  const next = settleBatchItem(current, item.code, {
    ok: report.ok,
    error: report.ok ? undefined : report.reasons.join(', '),
    version: stored?.version,
    transparencyOk: report.ok,
  })
  const index = batches.findIndex((batch) => batch.id === current.id)
  batches[index] = next
  return { batch: next, pngKey, report, webp: null as null, webpStatus: 'encoder-not-bundled' as const }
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
