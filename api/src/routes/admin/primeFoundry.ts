import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdminAccess } from '../../plugins/adminAuth.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET, validateSigilManifest } from '../../modules/prime/core/manifest.js'
import { PILOT_SIGILS } from '../../modules/prime/core/catalog.js'
import { CATALOG_APPROVAL, catalogCompleteness, proposedCatalog } from '../../modules/prime/core/proposedCatalog.js'
import { reservedConceptCodes, selectFoundryCodes, selectRemainingConcepts, selectTestConcepts } from '../../modules/prime/core/batches.js'
import { GEOMETRY_FAMILIES, planBatchDesigns, type GeometryFamily } from '../../modules/prime/core/geometryFamilies.js'
import { estimateBatchCost, FOUNDRY_IMAGE_MODEL, FOUNDRY_IMAGE_SIZE, imageQuality, parseSigilMetadata, sigilImagePrompt } from '../../modules/prime/core/imagePlan.js'
import { previewLocalFamily, readFoundryRaster, cancelFoundryBatch, listFoundryBatches, retryFoundryBatch, runNextFoundryBatchItem, storeLocalFamilyVersion, submitFoundryBatch } from '../../modules/prime/foundryBatchStore.js'
import { CANCEL_TEST_CONCEPTS, CERTIFICATION_CONCEPTS, activeGenerateAll, controlDurableBatch, controlGenerateAll, createGenerateAll, generateAllPreview, listDurableBatches, loadDurablePng, localGenerateAllReady, namedConceptCodes, persistReviewFocus, persistReviewStatus, persistSimilarityReviewed, saveFoundryRuntime, setCodesApplied, syncAssetReview } from '../../modules/prime/foundryDurable.js'
import { startGenerateAllWorker } from '../../modules/prime/foundryWorker.js'
import { markCatalogApprovedForGeneration, persistPublishedSigil, persistedCompletedCodes } from '../../modules/prime/foundryPersistence.js'
import { readPrimeAsset, writePrimeAsset } from '../../modules/prime/assetStore.js'
import { env } from '../../env.js'
import {
  approveCatalogConcepts,
  cancelFoundryJobs,
  enqueueFoundryJobs,
  foundryProgress,
  foundrySettingsView,
  listCatalog,
  listFoundryAudits,
  listFoundryJobs,
  listFoundryPresets,
  listFoundrySigils,
  markSimilarityReviewed,
  pauseFoundryJobs,
  reserveImageSpend,
  resumeFoundryJobs,
  retryFoundryJobs,
  revertSigilReview,
  recordReviewNote,
  reviewSigil,
  rollbackSigil,
  selectReviewVersion,
  searchFoundry,
  sigilAsset,
  tickFoundryQueue,
  updateFoundryMetadata,
  updateFoundrySettings,
} from '../../modules/prime/foundryState.js'
import { acceptV2Candidate, auditFoundryCatalog, generateV2Preview, readV2ContactSheet, readV2Summary, readV2Svg, regenerateV2Candidate } from '../../modules/prime/foundryV2Workspace.js'
import { V2_FAMILIES } from '../../modules/prime/core/foundryV2.js'
import { MOTIFS } from '../../modules/prime/core/foundryV3.js'
import { defaultV3Dir, keepCurrentArtwork, readV3Summary, readV3Svg, regenerateLocalCandidate, setLocalReview } from '../../modules/prime/foundryV3Workspace.js'
import { primeIsOpen, rejectPrimeDisabled } from '../../modules/prime/primeGate.js'
import { detectDomains } from '../../modules/prime/core/retrieval.js'

async function catalogForGeneration() {
  const persisted = await persistedCompletedCodes()
  const persistedCodes = new Set(persisted)
  return {
    concepts: listCatalog().map((entry) => ({
      ...entry,
      artworkComplete: entry.artworkComplete || persistedCodes.has(entry.publicCode),
    })),
    progress: foundryProgress(persisted),
    reservedCodes: reservedConceptCodes(listFoundryBatches()),
  }
}

function storedPng(key: string) {
  try {
    return readPrimeAsset(env.NODE_ENV, key)
  } catch {
    return null
  }
}

export const adminPrimeFoundryRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    return requireAdminAccess(request, reply)
  })

  app.get('/overview', async () => {
    const catalog = catalogCompleteness()
    return {
      pilotCount: PILOT_SIGILS.length,
      fullCatalogTarget: FULL_CATALOG_TARGET,
      domainTargets: DOMAIN_TARGETS,
      proposedCounts: catalog.counts,
      proposedTotal: catalog.total,
      catalogApproval: catalog.approval,
      bulkGenerationOpen: false,
      imageGenerationOpen: catalog.imageGenerationOpen,
      manifestIssues: validateSigilManifest(PILOT_SIGILS),
    }
  })

  app.get('/sigils', async () => ({ sigils: listFoundrySigils() }))

  app.get('/catalog', async () => ({
    ...(await catalogForGeneration()),
    approval: CATALOG_APPROVAL,
  }))

  app.post('/concepts/generation-approval', async () => {
    const entries = proposedCatalog().map((entry) => ({
      publicCode: entry.publicCode,
      name: entry.name,
      domain: entry.domain,
      category: entry.category,
      description: entry.description,
      assumptionStatement: entry.assumptionStatement,
      primaryKeywords: entry.primaryKeywords,
      synonyms: entry.synonyms,
    }))
    const stored = await markCatalogApprovedForGeneration(entries)
    return { approval: CATALOG_APPROVAL, ...stored, artworkPublished: false }
  })

  app.get('/batches', async () => ({ batches: [...listFoundryBatches(), ...await listDurableBatches()] }))

  app.get('/settings', async () => {
    const diversity = localGenerateAllReady()
    return { ...foundrySettingsView(), localGenerateAllReady: diversity.ok, localGenerateAllReason: diversity.ok ? null : diversity.reason }
  })

  app.get('/artwork/:code', async (request, reply) => {
    const params = z.object({ code: z.string() }).parse(request.params)
    const query = z.object({ version: z.coerce.number().int().optional() }).parse(request.query)
    const asset = sigilAsset(params.code, query.version)
    if (!asset) return reply.code(404).send({ error: 'Artwork was not found.' })
    if (asset.pngKey || asset.version) {
      const raster = asset.pngKey ? readFoundryRaster(asset.pngKey) : null
      const png = raster?.png ?? (asset.pngKey ? storedPng(asset.pngKey) : null) ?? await loadDurablePng(params.code, asset.version)
      if (png) {
        reply.header('content-type', 'image/png')
        return reply.send(png)
      }
    }
    reply.header('content-type', 'image/svg+xml')
    return reply.send(asset.svg)
  })

  app.post('/concepts/approve', async (request) => {
    const body = z.object({ codes: z.array(z.string()).min(1).max(50) }).parse(request.body)
    return approveCatalogConcepts(body.codes, request.auth?.userId ?? null)
  })

  app.post('/settings', async (request) => {
    const body = z
      .object({
        stylePrompt: z.string().min(8).max(800).optional(),
        concurrency: z.number().int().min(1).max(2).optional(),
        dailySpendLimitUsd: z.number().positive().nullable().optional(),
        unitCostAssumptionUsd: z.number().positive().nullable().optional(),
      })
      .parse(request.body)
    const saved = updateFoundrySettings({ ...body, actorId: request.auth?.userId ?? null })
    await saveFoundryRuntime()
    return saved
  })

  const designBody = z.object({
    publicCode: z.string(),
    primaryFamily: z.string().optional(),
    secondaryFamily: z.string().optional(),
    subtype: z.string().optional(),
    strokeScale: z.number().min(0.75).max(1.6).optional(),
    spacing: z.number().min(0.6).max(1.6).optional(),
    symmetry: z.number().min(-2).max(2).optional(),
    complexity: z.number().int().min(0).max(3).optional(),
    scale: z.number().min(0.72).max(1.15).optional(),
    margin: z.number().min(0).max(3).optional(),
    instruction: z.string().max(400).optional(),
  })
  function designAdjustments(body: z.infer<typeof designBody>) {
    const family = (value?: string) => GEOMETRY_FAMILIES.find((entry) => entry === value) as GeometryFamily | undefined
    return {
      primaryFamily: family(body.primaryFamily),
      secondaryFamily: family(body.secondaryFamily),
      subtype: body.subtype,
      strokeScale: body.strokeScale,
      spacing: body.spacing,
      symmetry: body.symmetry,
      complexity: body.complexity,
      scale: body.scale,
      margin: body.margin,
      instruction: body.instruction,
    }
  }

  app.post('/preview-design', async (request) => {
    const body = designBody.parse(request.body)
    const preview = previewLocalFamily(body.publicCode, designAdjustments(body))
    if (!preview) return { error: 'Concept was not found.' }
    return preview
  })

  app.post('/save-design', async (request) => {
    const body = designBody.parse(request.body)
    const stored = await storeLocalFamilyVersion(body.publicCode, 1024, designAdjustments(body))
    return { ...stored, published: false, publicCode: body.publicCode }
  })

  app.post('/review-focus', async (request) => {
    const body = z.object({ publicCode: z.string(), version: z.number().int().min(1) }).parse(request.body)
    const selected = selectReviewVersion(body.publicCode, body.version)
    if (!selected) return { error: 'That version was not found.' }
    await persistReviewFocus(body.publicCode, body.version)
    return selected
  })

  app.post('/similarity-reviewed', async (request) => {
    const body = z.object({ publicCode: z.string(), version: z.number().int().min(1) }).parse(request.body)
    const marked = markSimilarityReviewed(body.publicCode, body.version)
    if (!marked) return { error: 'That version was not found.' }
    await persistSimilarityReviewed(body.publicCode, body.version)
    return marked
  })

  app.post('/codes-applied', async (request) => {
    const body = z.object({
      publicCode: z.string(),
      version: z.number().int().min(1),
      codesApplied: z.boolean(),
    }).parse(request.body)
    return setCodesApplied({ ...body, actorId: request.auth?.userId ?? null })
  })

  app.get('/generate-all', async () => ({
    preview: generateAllPreview(reservedConceptCodes(listFoundryBatches())),
    certification: namedConceptCodes(CERTIFICATION_CONCEPTS),
    cancelTest: namedConceptCodes(CANCEL_TEST_CONCEPTS),
    job: await activeGenerateAll(),
  }))

  app.post('/generate-all', async (request) => {
    const body = z.object({
      action: z.enum(['create', 'pause', 'resume', 'cancel', 'retry']),
      mode: z.enum(['svg', 'image']).optional(),
      scope: z.enum(['catalog', 'certification', 'cancel-test']).optional(),
      idempotencyKey: z.string().min(8).max(120).optional(),
      spendConfirmed: z.boolean().optional(),
    }).parse(request.body)
    if (body.action === 'create') {
      if (!body.mode || !body.idempotencyKey) return { job: null, created: false, error: 'Choose a generation method before confirming. No job was created.' }
      const created = await createGenerateAll({ mode: body.mode, idempotencyKey: body.idempotencyKey, spendConfirmed: body.spendConfirmed === true, scope: body.scope })
      if (created.created && created.job && created.job.mode === 'svg') startGenerateAllWorker()
      if (created.created && created.job && created.job.mode === 'image') startGenerateAllWorker()
      return created
    }
    const controlled = await controlGenerateAll(body.action)
    if (body.action === 'resume' || body.action === 'retry') startGenerateAllWorker()
    return controlled
  })

  app.post('/metadata/draft', async (request) => {
    const body = z.object({ publicCode: z.string(), modelJson: z.string().optional() }).parse(request.body)
    const concept = listCatalog().find((entry) => entry.publicCode === body.publicCode)
    if (!concept) return { error: 'Concept was not found.', executed: false }
    const parsed = body.modelJson ? parseSigilMetadata(body.modelJson) : null
    return {
      executed: false,
      model: 'gpt-5-mini',
      liveMetadataCall: false,
      metadata: parsed ?? {
        description: concept.description,
        assumptionStatement: concept.assumptionStatement,
        primaryKeywords: concept.primaryKeywords,
        synonyms: concept.synonyms,
      },
    }
  })

  app.get('/presets', async () => ({ presets: listFoundryPresets() }))

  app.get('/jobs', async () => ({ jobs: listFoundryJobs() }))

  app.get('/audits', async () => ({ audits: listFoundryAudits() }))

  app.post('/review-notes', async (request) => {
    const body = z
      .object({
        publicCode: z.string(),
        criterion: z.string(),
        value: z.enum(['pass', 'needs', 'fail', '']),
      })
      .parse(request.body)
    return recordReviewNote({ ...body, actorId: request.auth?.userId ?? null })
  })

  app.post('/review', async (request) => {
    const body = z
      .object({
        publicCode: z.string(),
        status: z.enum(['approved', 'rejected', 'published', 'archived']),
      })
      .parse(request.body)
    const before = listFoundrySigils().find((sigil) => sigil.publicCode === body.publicCode)
    const result = reviewSigil({ ...body, actorId: request.auth?.userId ?? null })
    if (!result || !('sigil' in result) || !result.sigil) return result ?? { error: 'Sigil was not found.' }
    const reviewedVersion = result.sigil.versions.at(-1)?.version
    if (reviewedVersion && (body.status === 'approved' || body.status === 'rejected')) {
      await syncAssetReview(body.publicCode, reviewedVersion, body.status)
      await persistReviewStatus(body.publicCode, body.status)
    }
    if (result.sigil.status !== 'published') return result
    const asset = sigilAsset(body.publicCode, result.sigil.publishedVersion ?? undefined)
    try {
      if (!asset) throw new Error('Published artwork was not found.')
      const raster = asset.pngKey ? readFoundryRaster(asset.pngKey) : null
      const durablePng = raster?.png ?? await loadDurablePng(body.publicCode, asset.version)
      if (!durablePng) throw new Error('The master image is not available to store.')
      await persistPublishedSigil({
        publicCode: result.sigil.publicCode,
        name: result.sigil.name,
        domain: result.sigil.domain,
        category: result.sigil.category,
        description: result.sigil.description,
        assumptionStatement: result.sigil.assumptionStatement,
        primaryKeywords: result.sigil.primaryKeywords,
        synonyms: result.sigil.synonyms,
        version: asset.version,
        svg: asset.svg,
        hash: asset.hash,
        pngKey: asset.pngKey,
        transparencyOk: asset.transparencyOk,
        width: raster?.width ?? 1024,
        height: raster?.height ?? 1024,
      })
      if (asset.pngKey) writePrimeAsset(env.NODE_ENV, asset.pngKey, durablePng)
      await syncAssetReview(body.publicCode, asset.version, 'approved')
    } catch (error) {
      revertSigilReview(body.publicCode, before?.status ?? 'approved', before?.publishedVersion ?? null)
      return { error: error instanceof Error ? error.message : 'Publication was not stored.', stored: false }
    }
    return { ...result, stored: 'prime-dev' }
  })

  app.post('/rollback', async (request) => {
    const body = z.object({ publicCode: z.string(), version: z.number().int().min(1) }).parse(request.body)
    const result = rollbackSigil(body.publicCode, body.version, request.auth?.userId ?? null)
    return result ?? { error: 'Version was not found.' }
  })

  app.post('/metadata', async (request) => {
    const body = z
      .object({
        publicCode: z.string(),
        description: z.string().min(8).max(500).optional(),
        assumptionStatement: z.string().min(8).max(240).optional(),
        primaryKeywords: z.array(z.string().min(1).max(40)).min(1).max(12).optional(),
        synonyms: z.array(z.string().min(1).max(40)).max(8).optional(),
      })
      .parse(request.body)
    const result = updateFoundryMetadata({ ...body, actorId: request.auth?.userId ?? null })
    return result ?? { error: 'Sigil was not found.' }
  })

  app.post('/jobs', async (request) => {
    const body = z
      .object({
        action: z.enum(['enqueue', 'pause', 'resume', 'cancel', 'retry', 'tick']),
        codes: z.array(z.string()).max(12).optional(),
        operation: z.enum(['generate', 'regenerate']).optional(),
      })
      .parse(request.body)

    if (body.action === 'pause') return { jobs: pauseFoundryJobs() }
    if (body.action === 'resume') return { jobs: resumeFoundryJobs() }
    if (body.action === 'cancel') return { jobs: cancelFoundryJobs() }
    if (body.action === 'retry') return { jobs: retryFoundryJobs() }
    if (body.action === 'tick') return { job: tickFoundryQueue(), jobs: listFoundryJobs() }

    const codes = (body.codes ?? []).filter((code) => PILOT_SIGILS.some((sigil) => sigil.publicCode === code))
    return { jobs: enqueueFoundryJobs(codes.slice(0, 12), body.operation ?? 'generate') }
  })

  app.post('/search', async (request) => {
    const body = z
      .object({
        intention: z.string().min(3).max(500),
        threshold: z.number().min(0).max(1).default(0.15),
        includeUnpublished: z.boolean().default(false),
        limits: z
          .object({
            physical: z.number().int().min(0).max(4).optional(),
            emotional: z.number().int().min(0).max(4).optional(),
            mental: z.number().int().min(0).max(4).optional(),
            causal: z.number().int().min(0).max(4).optional(),
          })
          .default({}),
      })
      .parse(request.body)

    return {
      intention: body.intention,
      domains: detectDomains(body.intention),
      selections: searchFoundry({
        intention: body.intention,
        threshold: body.threshold,
        limits: body.limits,
        includeUnpublished: body.includeUnpublished,
      }),
    }
  })

  app.post('/batches', async (request) => {
    const body = z
      .object({
        action: z.enum(['create', 'run', 'cancel', 'retry']).default('create'),
        idempotencyKey: z.string().min(8).max(80).optional(),
        quantity: z.number().int().min(1).max(50).optional(),
        mode: z.enum(['svg', 'image']).optional(),
        purpose: z.enum(['test', 'bulk']).optional(),
        quality: z.enum(['low', 'medium', 'high']).optional(),
        styleNote: z.string().max(400).optional(),
        selection: z.enum(['remaining', 'explicit']).optional(),
        includeCompleted: z.boolean().optional(),
        domain: z.string().max(40).optional(),
        codes: z.array(z.string()).max(50).optional(),
        spendConfirmed: z.boolean().optional(),
        estimatedUnitUsd: z.number().positive().nullable().optional(),
        batchId: z.string().optional(),
      })
      .parse(request.body)

    if (body.action === 'run') {
      return { item: await runNextFoundryBatchItem(1024), batches: listFoundryBatches() }
    }
    if (body.action === 'cancel' && body.batchId) {
      const durable = await controlDurableBatch(body.batchId, 'cancel')
      if (durable) return { batch: durable, batches: [...listFoundryBatches(), ...await listDurableBatches()] }
      return { batch: cancelFoundryBatch(body.batchId), batches: listFoundryBatches() }
    }
    if (body.action === 'retry' && body.batchId) {
      const durable = await controlDurableBatch(body.batchId, 'retry')
      if (durable) {
        startGenerateAllWorker()
        return { batch: durable, batches: [...listFoundryBatches(), ...await listDurableBatches()] }
      }
      return { batch: retryFoundryBatch(body.batchId), batches: listFoundryBatches() }
    }

    if (!body.idempotencyKey) {
      return { batch: null, error: 'An idempotency key is required.', liveImageCall: false }
    }
    const catalog = (await catalogForGeneration()).concepts
    const purpose = body.purpose ?? 'bulk'
    const quality = imageQuality(body.quality)
    const reserved = reservedConceptCodes(listFoundryBatches())
    const pool = catalog.filter((entry) => !body.domain || entry.domain === body.domain)
    const explicit = selectFoundryCodes({
      catalog,
      generated: catalog.map((entry) => ({
        publicCode: entry.publicCode,
        status: entry.artworkStatus,
        transparencyOk: entry.transparencyOk,
      })),
      quantity: body.quantity ?? body.codes?.length ?? 1,
      codes: body.codes ?? [],
      source: 'selected',
    })
    const selected = purpose === 'test'
      ? selectTestConcepts(catalog.map((entry) => entry.publicCode), body.codes ?? [])
      : body.selection === 'explicit'
        ? explicit
        : selectRemainingConcepts({
            catalog: pool.map((entry) => entry.publicCode),
            completed: catalog.filter((entry) => entry.artworkComplete).map((entry) => entry.publicCode),
            reserved,
            quantity: body.quantity ?? 10,
            includeCompleted: body.includeCompleted,
          })
    if (selected.error) {
      return { batch: null, error: selected.error, preview: selected.codes, liveImageCall: false }
    }
    const alreadyReserved = selected.codes.find((code) => reserved.includes(code))
    if (alreadyReserved) {
      return { batch: null, error: `${alreadyReserved} is already reserved by an active job.`, preview: selected.codes, liveImageCall: false }
    }
    const mode = body.mode ?? 'svg'
    const estimate = estimateBatchCost(selected.codes.length, body.estimatedUnitUsd ?? foundrySettingsView().unitCostAssumptionUsd)
    const style = foundrySettingsView().stylePrompt
    const prompts = selected.codes.flatMap((code) => {
      const entry = catalog.find((concept) => concept.publicCode === code)
      if (!entry) return []
      return [{
        publicCode: entry.publicCode,
        name: entry.name,
        primaryMotif: entry.primaryMotif,
        secondaryGeometry: entry.secondaryGeometry,
        prompt: sigilImagePrompt({ style, styleNote: body.styleNote, concept: entry }),
      }]
    })
    const threeTest = mode === 'image' && purpose === 'test' && selected.codes.length === 3 && quality === 'low' && body.spendConfirmed === true
    if (mode === 'image' && purpose === 'test' && quality !== 'low') {
      return {
        batch: null,
        error: 'The three-sigil test is authorized only at low quality. Set quality back to low.',
        liveImageCall: false,
        preview: selected.codes,
      }
    }
    if (mode === 'image' && !threeTest) {
      return {
        batch: null,
        error: 'Live image generation is prepared and was not started. Set an explicit authorization before a paid batch.',
        estimate,
        images: selected.codes.length,
        quality,
        exclusions: 'Excludes input tokens, metadata generation, retries, editing, and other processing charges. This is not a guaranteed invoice.',
        request: prompts[0]?.prompt ?? '',
        prompts,
        model: FOUNDRY_IMAGE_MODEL,
        size: FOUNDRY_IMAGE_SIZE,
        quality,
        liveImageCall: false,
        preview: selected.codes,
      }
    }
    if (threeTest) {
      const spend = reserveImageSpend(selected.codes.length)
      if (!spend.ok) return { batch: null, error: spend.error, estimate: spend.estimate, liveImageCall: false }
    }
    const diversity = planBatchDesigns(selected.codes.flatMap((code) => {
      const entry = catalog.find((concept) => concept.publicCode === code)
      return entry ? [entry] : []
    }))
    const created = submitFoundryBatch({
      idempotencyKey: body.idempotencyKey,
      quantity: selected.codes.length,
      mode,
      codes: selected.codes,
      spendConfirmed: body.spendConfirmed ?? false,
      liveImageAuthorized: threeTest,
      estimatedUnitUsd: estimate.totalUsd,
      purpose,
      quality,
    })
    return { ...created, batches: listFoundryBatches(), liveImageCall: false, preview: selected.codes, estimate, diversity }
  })

  app.get('/v2/audit', async () => auditFoundryCatalog(null))

  app.post('/v2/preview', async () => {
    const summary = generateV2Preview()
    return { ...summary, candidates: summary.candidates.length, published: false }
  })

  app.get('/v2/preview', async (request) => {
    const summary = readV2Summary()
    if (!summary) return { generated: 0, candidates: [] }
    const domain = typeof (request.query as { domain?: unknown }).domain === 'string' ? (request.query as { domain: string }).domain : ''
    if (!domain) return summary
    return {
      ...summary,
      candidates: summary.candidates
        .filter((entry) => entry.domain === domain)
        .map((entry) => ({ ...entry, svg: readV2Svg(entry.code) })),
    }
  })

  app.get('/v2/contact-sheet', async (_request, reply) => {
    const html = readV2ContactSheet()
    if (!html) return reply.code(404).send({ error: 'Generate a preview first.' })
    return reply.type('text/html').send(html)
  })

  app.get('/v2/preview/:code', async (request, reply) => {
    const code = (request.params as { code: string }).code
    const svg = readV2Svg(code)
    if (!svg) return reply.code(404).send({ error: 'No preview for that sigil.' })
    return reply.type('image/svg+xml').send(svg)
  })

  app.post('/v2/preview/:code', async (request, reply) => {
    const code = (request.params as { code: string }).code
    const body = z.object({ family: z.enum(V2_FAMILIES).optional() }).parse(request.body ?? {})
    const next = regenerateV2Candidate(code, body.family)
    if (!next) return reply.code(404).send({ error: 'That sigil is not in the catalog.' })
    return next
  })

  app.post('/v2/accept', async (request) => {
    const body = z.object({ code: z.string().min(3), confirmOverwrite: z.boolean().default(false) }).parse(request.body ?? {})
    return acceptV2Candidate(body.code, body.confirmOverwrite)
  })

  const v3Dir = defaultV3Dir()
  app.get('/v3/pilot', async (request) => {
    const summary = readV3Summary(v3Dir)
    if (!summary) return { generated: 0, candidates: [], database: 'not_written' }
    const domain = typeof (request.query as { domain?: unknown }).domain === 'string' ? (request.query as { domain: string }).domain : ''
    const candidates = (summary.candidates ?? []).filter((entry) => !domain || entry.domain === domain)
    return {
      ...summary,
      database: 'not_written',
      motifs: MOTIFS.map((entry) => entry.id),
      candidates: candidates.map((entry) => ({ ...entry, svg: readV3Svg(v3Dir, String(entry.code ?? '')) })),
    }
  })

  app.post('/v3/pilot/:code', async (request, reply) => {
    const code = (request.params as { code: string }).code
    const body = z.object({ motifId: z.string().optional() }).parse(request.body ?? {})
    if (body.motifId && !MOTIFS.some((entry) => entry.id === body.motifId)) return reply.code(400).send({ error: 'Unknown motif.', database: 'not_written' })
    const next = regenerateLocalCandidate(v3Dir, code, body.motifId)
    if (!next) return reply.code(404).send({ error: 'That sigil is not in the 48-sigil V3 pilot.', database: 'not_written' })
    return next
  })

  app.post('/v3/review', async (request) => {
    const body = z.object({
      code: z.string().min(3),
      status: z.enum(['needs_review', 'accepted_for_review', 'rejected', 'revision_required']),
      confirm: z.boolean().default(false),
    }).parse(request.body ?? {})
    return setLocalReview(v3Dir, body.code, body.status, body.confirm)
  })

  app.post('/v3/keep', async (request) => {
    const body = z.object({ code: z.string().min(3) }).parse(request.body ?? {})
    return keepCurrentArtwork(body.code)
  })
}
