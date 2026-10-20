import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { SHARED_AUDIO_ASSET_IDS } from '../config/rayd8Expansion.js'
import { sendAuthRequired } from '../http/errors.js'
import { getMuxPlaybackToken } from '../services/admin/muxAdmin.js'
import { composePrescription } from '../modules/prime/core/agent.js'
import { completeAgentDraft } from '../modules/prime/core/agentModel.js'
import { allowProposalRequest, buildConversationTurn, latestUserText, proposeFromTools, PRIME_AGENT_MODEL } from '../modules/prime/core/propose.js'
import { interpretAdjustment, validateLivePatch } from '../modules/prime/core/sessionCompose.js'
import { createDefaultPrescription, primePrescriptionSchema } from '../modules/prime/core/prescription.js'
import { deletePrimeAsset, readPrimeAsset, writePrimeAsset } from '../modules/prime/assetStore.js'
import { publishedFoundrySigils, searchFoundry } from '../modules/prime/foundryState.js'
import { listSavedSessions, publishedAgentCatalog, readSavedSession, saveSession, selectableSigils } from '../modules/prime/savedSessions.js'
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
    }).parse(request.query)
    return { sigils: await selectableSigils(query.q ?? '', query.domain) }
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
      })
      .parse(request.body)
    const catalog = await publishedAgentCatalog()
    const musicIds = SHARED_AUDIO_ASSET_IDS
    const preview = buildConversationTurn({ messages: body.messages, catalog, musicIds })
    if (preview.followUp) {
      return { ...preview, modelName: PRIME_AGENT_MODEL, applied: false, liveCall: false }
    }
    const model = await completeAgentDraft({
      intention: latestUserText(body.messages),
      published: catalog.map((sigil) => ({
        publicCode: sigil.publicCode,
        name: sigil.name,
        domain: sigil.domain,
      })),
      musicIds,
    })
    const turn = model.draft
      ? buildConversationTurn({
          messages: body.messages,
          catalog,
          musicIds,
          draft: model.draft,
          modelUsed: model.live,
        })
      : preview
    return {
      ...turn,
      modelName: PRIME_AGENT_MODEL,
      model: model.live ? PRIME_AGENT_MODEL : null,
      liveCall: model.live,
      applied: false,
      notice: model.notice ?? turn.notice,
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
      deferred: [...interpreted.deferred, ...result.deferred],
      proposal: result.ok ? result.next : null,
      reason: result.ok ? null : result.reason,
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
    const assetId = SHARED_AUDIO_ASSET_IDS[0]
    if (!assetId || !SHARED_AUDIO_ASSET_IDS.includes(assetId)) {
      return reply.code(404).send({ error: 'No shared audio asset is allowlisted.' })
    }
    const token = await getMuxPlaybackToken(assetId)
    if (!token) {
      return reply.code(404).send({ error: 'Mux playback is not configured.', code: 'mux_unavailable' })
    }
    return { assetId, ...token }
  })
}
