import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { requireAdminAccess } from '../../plugins/adminAuth.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET, validateSigilManifest } from '../../modules/prime/core/manifest.js'
import { PILOT_SIGILS } from '../../modules/prime/core/catalog.js'
import { catalogCompleteness } from '../../modules/prime/core/proposedCatalog.js'
import {
  cancelFoundryBatch,
  listFoundryBatches,
  retryFoundryBatch,
  runNextFoundryBatchItem,
  submitFoundryBatch,
} from '../../modules/prime/foundryBatchStore.js'
import {
  cancelFoundryJobs,
  enqueueFoundryJobs,
  listFoundryAudits,
  listFoundryJobs,
  listFoundryPresets,
  listFoundrySigils,
  pauseFoundryJobs,
  resumeFoundryJobs,
  retryFoundryJobs,
  reviewSigil,
  rollbackSigil,
  searchFoundry,
  tickFoundryQueue,
  updateFoundryMetadata,
} from '../../modules/prime/foundryState.js'
import { primeIsOpen, rejectPrimeDisabled } from '../../modules/prime/primeGate.js'
import { detectDomains } from '../../modules/prime/core/retrieval.js'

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

  app.get('/presets', async () => ({ presets: listFoundryPresets() }))

  app.get('/jobs', async () => ({ jobs: listFoundryJobs() }))

  app.get('/audits', async () => ({ audits: listFoundryAudits() }))

  app.post('/review', async (request) => {
    const body = z
      .object({
        publicCode: z.string(),
        status: z.enum(['approved', 'rejected', 'published', 'archived']),
      })
      .parse(request.body)
    const result = reviewSigil({ ...body, actorId: request.auth?.userId ?? null })
    return result ?? { error: 'Sigil was not found.' }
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
        codes: z.array(z.string()).max(50).optional(),
        spendConfirmed: z.boolean().optional(),
        estimatedUnitUsd: z.number().positive().nullable().optional(),
        batchId: z.string().optional(),
      })
      .parse(request.body)

    if (body.action === 'run') {
      return { item: runNextFoundryBatchItem(), batches: listFoundryBatches() }
    }
    if (body.action === 'cancel' && body.batchId) {
      return { batch: cancelFoundryBatch(body.batchId), batches: listFoundryBatches() }
    }
    if (body.action === 'retry' && body.batchId) {
      return { batch: retryFoundryBatch(body.batchId), batches: listFoundryBatches() }
    }

    if (!body.idempotencyKey) {
      return { batch: null, error: 'An idempotency key is required.', liveImageCall: false }
    }
    const created = submitFoundryBatch({
      idempotencyKey: body.idempotencyKey,
      quantity: body.quantity ?? 1,
      mode: body.mode ?? 'svg',
      codes: body.codes ?? [],
      spendConfirmed: body.spendConfirmed ?? false,
      liveImageAuthorized: false,
      estimatedUnitUsd: body.estimatedUnitUsd ?? null,
    })
    return { ...created, batches: listFoundryBatches(), liveImageCall: false }
  })
}
