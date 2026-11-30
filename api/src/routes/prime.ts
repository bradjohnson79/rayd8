import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { SHARED_AUDIO_ASSET_IDS } from '../config/rayd8Expansion.js'
import { sendAuthRequired } from '../http/errors.js'
import { getMuxPlaybackToken } from '../services/admin/muxAdmin.js'
import { composePrescription } from '../modules/prime/core/agent.js'
import { completeAgentDraft, fallbackNotice, primeAiProvider, type AgentFailureClass, type AgentTurnDiagnostics } from '../modules/prime/core/agentModel.js'
import { allowProposalRequest, buildConversationTurn, latestUserText, proposeFromTools, PRIME_AGENT_MODEL } from '../modules/prime/core/propose.js'
import { interpretAdjustment, validateLivePatch } from '../modules/prime/core/sessionCompose.js'
import { assumptionSigilCacheKey, artworkHash } from '../modules/prime/core/artworkSeparation.js'
import { PRIME_CELLULAR_FLOW_ENABLED } from '../modules/prime/core/cellularFlow.js'
import { createDefaultPrescription, primePrescriptionSchema } from '../modules/prime/core/prescription.js'
import { deletePrimeAsset, readPrimeAsset, writePrimeAsset } from '../modules/prime/assetStore.js'
import { publishedFoundrySigils, searchFoundry, sigilAsset } from '../modules/prime/foundryState.js'
import { readCandidateCollection, readCandidateSigil } from '../modules/prime/candidateSigils.js'
import { loadPublishedArtwork } from '../modules/prime/foundryPersistence.js'
import { listSavedSessions, publishedAgentCatalog, readSavedSession, saveSession, selectableSigils } from '../modules/prime/savedSessions.js'
import { primePlanAllowed } from '../modules/prime/core/access.js'
import { primeIsOpen, rejectPrimeDisabled } from '../modules/prime/primeGate.js'
import { env } from '../env.js'

const faceSchema = z.object({
  avatar: z.enum(['male', 'female']),
  imageDataUrl: z.string().max(2_500_000),
})

const composeSchema = z.object({
  intention: z.string().min(3).max(500),
  durationMinutes: z.number().int().min(5).max(120),
  rotationSeconds: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]),
  intensity: z.number().int().min(1).max(8),
  cymatics: z.boolean(),
  audioMode: z.enum(['music', 'cymatics', 'both']),
})

const faces = new Map<string, { avatar: 'male' | 'female'; storageKey: string }>()

function requireUser(
  request: { auth?: { userId?: string } | null },
  reply: Parameters<typeof sendAuthRequired>[0],
) {
  if (!request.auth?.userId) {
    sendAuthRequired(reply)
    return null
  }
  return request.auth.userId
}

export const primeRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preHandler', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!request.auth?.userId) {
      return sendAuthRequired(reply)
    }
    if (!primePlanAllowed(request.auth.plan, request.auth.role)) {
      return reply.code(403).send({ error: 'RAYD8 Prime is included with RAYD8 Amrita.' })
    }
  })

  app.get('/v1/prime/status', async (_request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    return { enabled: true }
  })

  app.get('/v1/prime/sigils/selectable', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    const query = z.object({
      q: z.string().max(80).optional(),
      domain: z.enum(['physical', 'emotional', 'mental', 'causal']).optional(),
      offset: z.coerce.number().int().min(0).max(1000).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
    }).parse(request.query)
    return selectableSigils(query.q ?? '', query.domain, query.offset, query.limit)
  })

  app.get('/v1/prime/candidate-sigils', async (request, reply) => {
    if (!primeIsOpen() || env.NODE_ENV !== 'development') {
      return reply.code(404).send({ error: 'Candidate sigils are not available.' })
    }
    if (!requireUser(request, reply)) {
      return
    }
    const sigils = readCandidateCollection()
    return { codes: sigils.map((sigil) => sigil.code), sigils }
  })

  app.get('/v1/prime/candidate-sigils/:code', async (request, reply) => {
    if (!primeIsOpen() || env.NODE_ENV !== 'development') {
      return reply.code(404).send({ error: 'Candidate sigils are not available.' })
    }
    if (!requireUser(request, reply)) {
      return
    }
    const params = z.object({ code: z.string().max(80) }).parse(request.params)
    const svg = readCandidateSigil(params.code)
    if (!svg) {
      return reply.code(404).send({ error: 'Candidate sigil was not found.' })
    }
    reply.header('content-type', 'image/svg+xml; charset=utf-8')
    reply.header('cache-control', 'no-store')
    return reply.send(svg)
  })

  app.get('/v1/prime/sigils/:code/artwork', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    const params = z.object({ code: z.string().max(80) }).parse(request.params)
    const asset = (await loadPublishedArtwork(params.code)) ?? sigilAsset(params.code)
    if (!asset || asset.status !== 'published' || asset.version !== asset.publishedVersion || asset.transparencyOk === false) {
      return reply.code(404).send({ error: 'Published artwork was not found.' })
    }
    const markAssumption = (hash: string) => {
      const version = asset.publishedVersion ?? asset.version
      reply.header('x-rayd8-artwork-kind', 'assumption-sigil')
      reply.header('x-rayd8-artwork-version', String(version))
      reply.header('x-rayd8-artwork-cache', assumptionSigilCacheKey(params.code, version, hash))
      reply.header('cache-control', 'no-store')
    }
    markAssumption(artworkHash(asset.svg))
    reply.header('content-type', 'image/svg+xml; charset=utf-8')
    return reply.send(asset.svg)
  })

  app.get('/v1/prime/sessions', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const sessions = await listSavedSessions(userId)
    if (!sessions) {
      return reply.code(409).send({ error: 'Prime development database is not connected.' })
    }
    return {
      sessions: sessions.map((session) => ({
        id: session.id,
        name: session.name,
        updatedAt: session.updatedAt,
        warnings: session.warnings,
      })),
    }
  })

  app.get('/v1/prime/sessions/:sessionId', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const params = z.object({ sessionId: z.string().uuid() }).parse(request.params)
    const session = await readSavedSession(userId, params.sessionId)
    if (!session) {
      return reply.code(409).send({ error: 'Prime development database is not connected.' })
    }
    if ('missing' in session) {
      return reply.code(404).send({ error: 'Saved session was not found.' })
    }
    return session
  })

  app.post('/v1/prime/sessions', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const body = z.object({
      name: z.string().trim().min(1).max(80),
      prescription: primePrescriptionSchema,
    }).parse(request.body)
    const saved = await saveSession(userId, body.name, body.prescription)
    if (saved.error === 'unavailable') {
      return reply.code(409).send({ error: 'Prime development database is not connected.' })
    }
    if (saved.error === 'missing') {
      return reply.code(422).send({ error: 'Choose a published sigil for each missing entry.', missing: saved.missing })
    }
    return saved
  })

  app.get('/v1/prime/prescription/default', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    return { prescription: createDefaultPrescription() }
  })

  app.get('/v1/prime/sigils/published', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    return {
      sigils: publishedFoundrySigils().map((sigil) => ({
        publicCode: sigil.publicCode,
        name: sigil.name,
        domain: sigil.domain,
        publishedVersion: sigil.publishedVersion,
        svg: sigil.svg,
      })),
    }
  })

  app.post('/v1/prime/sigils/retrieve', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    const body = z
      .object({
        intention: z.string().min(3).max(500),
        threshold: z.number().min(0).max(1).default(0.2),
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
      selections: searchFoundry({
        intention: body.intention,
        threshold: body.threshold,
        limits: body.limits,
      }),
    }
  })

  app.post('/v1/prime/agent/compose', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    const answers = composeSchema.parse(request.body)
    const result = composePrescription(answers)
    if (!result.prescription) {
      return reply.code(422).send({ error: 'No valid prescription could be composed.', missing: result.missing })
    }
    return { ...result, prescription: primePrescriptionSchema.parse(result.prescription) }
  })

  app.post('/v1/prime/agent/propose', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    if (!allowProposalRequest(userId)) {
      return reply.code(429).send({ error: 'Prime proposal rate limit reached.' })
    }
    const body = z
      .object({
        intention: z.string().trim().min(3).max(500),
        draft: z
          .object({
            explanation: z.string().max(800).optional(),
            durationMinutes: z.number().int().min(5).max(120).optional(),
            rotationSeconds: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]).optional(),
            musicId: z.string().max(120).nullable().optional(),
            playlists: primePrescriptionSchema.shape.playlists.optional(),
          })
          .optional(),
      })
      .parse(request.body)
    const proposal = proposeFromTools({
      intention: body.intention,
      catalog: await publishedAgentCatalog(),
      musicIds: SHARED_AUDIO_ASSET_IDS,
      draft: body.draft,
      modelUsed: false,
    })
    return {
      ...proposal,
      modelName: PRIME_AGENT_MODEL,
      liveCall: false,
      applied: false,
      note: 'Validated proposal. A live model turn uses /v1/prime/agent/turn.',
    }
  })

  app.post('/v1/prime/agent/turn', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    if (!allowProposalRequest(userId)) {
      return reply.code(429).send({ error: 'Prime proposal rate limit reached.' })
    }
    const body = z
      .object({
        messages: z
          .array(
            z.object({
              role: z.enum(['user', 'assistant']),
              content: z.string().trim().min(1).max(500),
            }),
          )
          .min(1)
          .max(12),
        prescription: primePrescriptionSchema.optional(),
      })
      .parse(request.body)
    const catalog = await publishedAgentCatalog()
    const musicIds = SHARED_AUDIO_ASSET_IDS
    const requestId = request.id
    const preview = buildConversationTurn({ messages: body.messages, catalog, musicIds, basePrescription: body.prescription })
    if (preview.followUp) {
      const early: AgentTurnDiagnostics = {
        model: PRIME_AGENT_MODEL,
        provider: primeAiProvider(),
        executionMode: 'deterministic_fallback',
        fallbackReason: 'clarifying_question',
        failureClass: null,
        validationStatus: 'skipped',
        durationMs: 0,
        requestId,
      }
      request.log.info(early, 'prime agent turn')
      return {
        ...preview,
        model: null,
        modelName: PRIME_AGENT_MODEL,
        executionMode: early.executionMode,
        fallbackReason: early.fallbackReason,
        failureClass: null,
        validationStatus: early.validationStatus,
        durationMs: early.durationMs,
        requestId: early.requestId,
        applied: false,
        liveCall: false,
      }
    }
    const appliedSummary = body.prescription
      ? `duration ${body.prescription.durationMinutes} minutes; sigils ${Object.values(body.prescription.playlists).flat().map((item) => item.sigilCode).join(', ')}; palette ${body.prescription.hexGrid.spectralPalette.join(', ')}${PRIME_CELLULAR_FLOW_ENABLED ? `; cellular flow ${body.prescription.fibonacciFlow.flowIntensity}` : ''}`
      : undefined
    const model = await completeAgentDraft({
      intention: latestUserText(body.messages),
      messages: body.messages,
      published: catalog.map((sigil) => ({
        publicCode: sigil.publicCode,
        name: sigil.name,
        domain: sigil.domain,
      })),
      musicIds,
      requestId,
      appliedSummary,
    })
    if (!model.draft || model.diagnostics.executionMode !== 'live_ai') {
      const failureClass = model.diagnostics.failureClass
      request.log.info({ ...model.diagnostics, failureClass }, 'prime agent turn')
      return {
        proposal: null,
        explanation: fallbackNotice(model.diagnostics.fallbackReason) ?? 'The model did not compose a session.',
        gaps: [],
        followUp: null,
        notice: fallbackNotice(model.diagnostics.fallbackReason),
        model: null,
        modelName: model.diagnostics.model,
        provider: model.diagnostics.provider,
        executionMode: model.diagnostics.executionMode,
        fallbackReason: model.diagnostics.fallbackReason,
        failureClass,
        validationStatus: 'invalid',
        durationMs: model.diagnostics.durationMs,
        requestId,
        liveCall: false,
        applied: false,
      }
    }
    const turn = buildConversationTurn({
      messages: body.messages,
      catalog,
      musicIds,
      draft: model.draft,
      modelUsed: true,
      reportedModel: model.diagnostics.model,
      basePrescription: body.prescription,
    })
    const failureClass: AgentFailureClass | null = turn.proposal
      ? null
      : turn.gaps.some((gap) => gap.includes('is not a published sigil'))
        ? 'unpublished_sigil'
        : 'invalid_prescription'
    const agentDiagnostics: AgentTurnDiagnostics = {
      ...model.diagnostics,
      failureClass,
      validationStatus: turn.proposal ? 'valid' : 'invalid',
    }
    request.log.info(agentDiagnostics, 'prime agent turn')
    return {
      ...turn,
      proposal: failureClass ? null : turn.proposal,
      model: failureClass ? null : model.diagnostics.model,
      modelName: model.diagnostics.model,
      provider: model.diagnostics.provider,
      executionMode: model.diagnostics.executionMode,
      fallbackReason: null,
      failureClass,
      validationStatus: agentDiagnostics.validationStatus,
      durationMs: agentDiagnostics.durationMs,
      requestId: agentDiagnostics.requestId,
      liveCall: failureClass === null,
      applied: false,
      notice: failureClass === 'unpublished_sigil'
        ? 'The model named a sigil that is not published. No session was composed.'
        : failureClass === 'invalid_prescription'
          ? 'The model response was not a valid session. No session was composed.'
          : turn.notice,
    }
  })

  app.post('/v1/prime/agent/adjust', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    if (!allowProposalRequest(userId)) {
      return reply.code(429).send({ error: 'Prime proposal rate limit reached.' })
    }
    const body = z
      .object({
        text: z.string().trim().min(3).max(500),
        revision: z.number().int().min(0),
        expectedRevision: z.number().int().min(0),
        prescription: primePrescriptionSchema,
      })
      .parse(request.body)
    const catalog = await publishedAgentCatalog()
    const interpreted = interpretAdjustment(body.text, body.prescription)
    if (interpreted.undo) {
      return { applied: false, liveCall: false, undo: true, deferred: interpreted.deferred, proposal: null, reason: interpreted.reason }
    }
    if (interpreted.reason && Object.keys(interpreted.patch).length === 0) {
      return {
        applied: false,
        liveCall: false,
        undo: false,
        deferred: interpreted.deferred,
        proposal: null,
        reason: interpreted.reason,
        failureClass: /not published/.test(interpreted.reason) ? 'unpublished_sigil' : 'unsupported_adjustment',
      }
    }
    const result = validateLivePatch({
      base: body.prescription,
      revision: body.revision,
      expectedRevision: body.expectedRevision,
      patch: interpreted.patch,
      catalog,
    })
    return {
      applied: false,
      liveCall: false,
      undo: false,
      deferred: [...interpreted.deferred, ...result.deferred],
      proposal: result.ok ? result.next : null,
      reason: result.ok ? null : result.reason,
      failureClass: result.ok ? null : /not published/.test(result.reason) ? 'unpublished_sigil' : 'unsupported_adjustment',
    }
  })

  app.post('/v1/prime/faces', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const body = faceSchema.parse(request.body)
    const match = /^data:image\/(png|jpeg|webp);base64,([a-z0-9+/=\s]+)$/i.exec(body.imageDataUrl)
    if (!match?.[2]) {
      return reply.code(400).send({ error: 'Face image must be a PNG, JPEG, or WebP data URL.' })
    }
    const bytes = Buffer.from(match[2], 'base64')
    if (bytes.length > 1_500_000) {
      return reply.code(400).send({ error: 'Face image is too large.' })
    }
    const key = `faces/${userId}.webp`
    writePrimeAsset(env.NODE_ENV, key, bytes)
    faces.set(userId, { avatar: body.avatar, storageKey: key })
    return { avatar: body.avatar, stored: true }
  })

  app.get('/v1/prime/faces/current', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const face = faces.get(userId)
    if (!face) {
      return { face: null }
    }
    const bytes = readPrimeAsset(env.NODE_ENV, face.storageKey)
    return {
      face: {
        avatar: face.avatar,
        imageDataUrl: `data:image/webp;base64,${bytes.toString('base64')}`,
      },
    }
  })

  app.delete('/v1/prime/faces/current', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    const userId = requireUser(request, reply)
    if (!userId) {
      return
    }
    const face = faces.get(userId)
    if (face) {
      deletePrimeAsset(env.NODE_ENV, face.storageKey)
      faces.delete(userId)
    }
    return { removed: true }
  })

  app.get('/v1/prime/music-token', async (request, reply) => {
    if (!primeIsOpen()) {
      return rejectPrimeDisabled(reply)
    }
    if (!requireUser(request, reply)) {
      return
    }
    const assetId = typeof request.query === 'object' && request.query && 'assetId' in request.query
      ? String((request.query as { assetId?: unknown }).assetId ?? '')
      : ''
    const selected = assetId || SHARED_AUDIO_ASSET_IDS[0]
    if (!selected || !SHARED_AUDIO_ASSET_IDS.includes(selected as (typeof SHARED_AUDIO_ASSET_IDS)[number])) {
      return reply.code(404).send({ error: 'That track is not on the approved music list.' })
    }
    const token = await getMuxPlaybackToken(selected)
    if (!token) {
      return reply.code(404).send({ error: 'Mux playback is not configured.', code: 'mux_unavailable' })
    }
    return { assetId: selected, ...token }
  })
}
