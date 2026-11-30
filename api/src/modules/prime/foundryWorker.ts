import { nextGenerateAllItem, paidGenerateAllBlocker, pendingGenerateAllPace, settleGenerateAllItem, takeInjectedFailure } from './foundryDurable.js'
import { storeLocalFamilyVersion } from './foundryBatchStore.js'
import { requestSigilPng } from './foundryImage.js'
import { designPlanFor } from './core/geometryFamilies.js'
import { sigilImagePrompt } from './core/imagePlan.js'
import { proposedCatalog } from './core/proposedCatalog.js'
import { foundrySettingsView } from './foundryState.js'
import { processImageMaster, pngAsSvg } from './core/raster.js'
import { appendAssetVersion, ensureDraftFromCatalog } from './foundryState.js'
import { persistArtworkVersion } from './foundryDurable.js'
import { createHash } from 'node:crypto'

let pumping = false

export function startGenerateAllWorker() {
  if (pumping) return
  pumping = true
  void pump()
}

async function pump() {
  try {
    for (;;) {
      const pace = await pendingGenerateAllPace()
      if (pace > 0) await new Promise((resolve) => setTimeout(resolve, pace))
      const next = await nextGenerateAllItem()
      if (!next) break
      if (next.mode === 'svg') {
        const injected = await takeInjectedFailure(next.jobId, next.code)
        if (injected) {
          await settleGenerateAllItem({ jobId: next.jobId, itemId: next.itemId, ok: false, version: null, error: injected, transparencyOk: false })
          continue
        }
      }
      if (next.mode === 'image') {
        const blocker = paidGenerateAllBlocker()
        if (blocker) {
          await settleGenerateAllItem({ jobId: next.jobId, itemId: next.itemId, ok: false, version: null, error: blocker, transparencyOk: false })
          continue
        }
        await runPaidItem(next)
        continue
      }
      const stored = await storeLocalFamilyVersion(next.code, 1024)
      await settleGenerateAllItem({
        jobId: next.jobId,
        itemId: next.itemId,
        ok: stored.ok,
        version: stored.version,
        error: stored.error,
        transparencyOk: stored.transparencyOk,
      })
    }
  } finally {
    pumping = false
  }
}

async function runPaidItem(next: { jobId: string; itemId: string; code: string }) {
  const concept = proposedCatalog().find((entry) => entry.publicCode === next.code)
  if (!concept) {
    await settleGenerateAllItem({ jobId: next.jobId, itemId: next.itemId, ok: false, version: null, error: 'Concept was not found.', transparencyOk: false })
    return
  }
  const generated = await requestSigilPng(sigilImagePrompt({ style: foundrySettingsView().stylePrompt, concept }), 'low')
  if (!generated.ok) {
    await settleGenerateAllItem({ jobId: next.jobId, itemId: next.itemId, ok: false, version: null, error: generated.error, transparencyOk: false })
    return
  }
  ensureDraftFromCatalog(next.code)
  const processed = processImageMaster(generated.rgba, generated.width, generated.height)
  const plan = designPlanFor(concept)
  const pngKey = `prime-dev/sigils/${next.code}-v${Date.now().toString(36)}.png`
  const stored = appendAssetVersion({
    publicCode: next.code,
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
    await settleGenerateAllItem({
      jobId: next.jobId,
      itemId: next.itemId,
      ok: false,
      version: stored?.version ?? null,
      error: error instanceof Error ? error.message : 'The image could not be stored.',
      transparencyOk: false,
    })
    return
  }
  await settleGenerateAllItem({
    jobId: next.jobId,
    itemId: next.itemId,
    ok: processed.report.ok,
    version: stored?.version ?? null,
    error: processed.report.ok ? null : processed.report.reasons.join(', '),
    transparencyOk: processed.report.ok,
  })
}
