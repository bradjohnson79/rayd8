import OpenAI from 'openai'
import { env } from '../../../env.js'
import { FREQUENCY_FORMULAS, OUTPUT_PROFILES } from './audio.js'
import { SPECTRAL_IDS } from './palette.js'
import { DEEPSEEK_FLASH_MODEL, GPT5_MINI_MODEL, PRIME_CAPABILITIES, type ProposalDraft } from './propose.js'
import { getPrimeCapabilities } from './capabilities.js'
import { PRIME_CELLULAR_FLOW_ENABLED } from './cellularFlow.js'
import { PRIME_MUSIC_TRACKS } from './musicCatalog.js'

const MAX_COMPLETION_TOKENS = 4000
const MODEL_TIMEOUT_MS = 45_000

export type AgentFallbackReason =
  | 'missing_key'
  | 'authentication_rejected'
  | 'permission_denied'
  | 'invalid_request'
  | 'rate_limited'
  | 'timeout'
  | 'empty_reply'
  | 'invalid_json'
  | 'unreachable'
  | 'model_unavailable'
  | 'clarifying_question'
  | 'local_composition'

export type AgentFailureClass =
  | 'missing_credentials'
  | 'invalid_credentials'
  | 'model_unavailable'
  | 'timeout'
  | 'rate_limited'
  | 'provider_error'
  | 'malformed_response'
  | 'invalid_prescription'
  | 'unsupported_adjustment'
  | 'unpublished_sigil'

export interface AgentTurnDiagnostics {
  model: string
  provider: 'openrouter' | 'openai'
  executionMode: 'live_ai' | 'deterministic_fallback'
  fallbackReason: AgentFallbackReason | null
  failureClass: AgentFailureClass | null
  validationStatus: 'valid' | 'invalid' | 'skipped'
  durationMs: number
  requestId: string
}

export function classifyAgentFailure(error: unknown): AgentFallbackReason {
  const record = error && typeof error === 'object' ? (error as { status?: number; name?: string }) : null
  const status = Number(record?.status ?? 0)
  const name = error instanceof Error ? error.name : String(record?.name ?? '')
  const ctor = error instanceof Error ? error.constructor.name : ''
  const message = error instanceof Error ? error.message : ''
  if (status === 401) return 'authentication_rejected'
  if (status === 403) return 'permission_denied'
  if (status === 400) return 'invalid_request'
  if (status === 404) return 'model_unavailable'
  if (status === 429) return 'rate_limited'
  if (status >= 500) return 'unreachable'
  if (status === 408 || name === 'APIConnectionTimeoutError' || ctor === 'APIConnectionTimeoutError' || name === 'TimeoutError' || /timed? ?out/i.test(message)) return 'timeout'
  if (error instanceof SyntaxError) return 'invalid_json'
  return 'unreachable'
}

export function failureClassFor(reason: AgentFallbackReason | null): AgentFailureClass | null {
  if (reason === 'missing_key') return 'missing_credentials'
  if (reason === 'authentication_rejected' || reason === 'permission_denied') return 'invalid_credentials'
  if (reason === 'model_unavailable') return 'model_unavailable'
  if (reason === 'timeout') return 'timeout'
  if (reason === 'rate_limited') return 'rate_limited'
  if (reason === 'empty_reply' || reason === 'invalid_json') return 'malformed_response'
  if (reason === 'invalid_request' || reason === 'unreachable') return 'provider_error'
  return null
}

export function fallbackNotice(reason: AgentFallbackReason | null) {
  if (reason === 'authentication_rejected' || reason === 'permission_denied') return 'The model did not compose a session. The API credentials were rejected.'
  if (reason === 'missing_key') return 'The model did not compose a session. No API key is configured.'
  if (reason === 'model_unavailable') return 'The model did not compose a session. The requested model is not available.'
  if (reason === 'timeout') return 'The model did not compose a session. The provider timed out.'
  if (reason === 'rate_limited') return 'The model did not compose a session. The provider rate limit was reached.'
  if (reason === 'empty_reply' || reason === 'invalid_json') return 'The model did not compose a session. The model response was malformed.'
  if (reason === 'invalid_request') return 'The model did not compose a session. The provider rejected the request.'
  if (reason === 'unreachable') return 'The model did not compose a session. The provider could not be reached.'
  return null
}

function diagnostics(input: {
  model: string
  provider: 'openrouter' | 'openai'
  executionMode: AgentTurnDiagnostics['executionMode']
  fallbackReason: AgentTurnDiagnostics['fallbackReason']
  validationStatus: AgentTurnDiagnostics['validationStatus']
  started: number
  requestId: string
}): AgentTurnDiagnostics {
  return {
    model: input.model,
    provider: input.provider,
    executionMode: input.executionMode,
    fallbackReason: input.fallbackReason,
    failureClass: failureClassFor(input.fallbackReason),
    validationStatus: input.validationStatus,
    durationMs: Date.now() - input.started,
    requestId: input.requestId,
  }
}

export function primeAiProvider(): 'openrouter' | 'openai' {
  const value = process.env.PRIME_AI_PROVIDER?.trim() || env.PRIME_AI_PROVIDER
  return value === 'openai' ? 'openai' : 'openrouter'
}

export function primeAiModel() {
  const requested = process.env.PRIME_AI_MODEL?.trim() || env.PRIME_AI_MODEL?.trim() || ''
  if (primeAiProvider() === 'openai') return requested || GPT5_MINI_MODEL
  return requested || DEEPSEEK_FLASH_MODEL
}

export function openRouterKey() {
  return (
    process.env.OPENROUTER_API_KEY?.trim() ||
    env.OPENROUTER_API_KEY?.trim() ||
    process.env.OPEN_ROUTER_API_KEY?.trim() ||
    env.OPEN_ROUTER_API_KEY?.trim() ||
    ''
  )
}

export type ModelLookupState = 'listed' | 'missing' | 'unauthorized' | 'unreachable'

let confirmedOpenRouterModel: { model: string; at: number } | null = null

export function resetPrimeModelCheck() {
  confirmedOpenRouterModel = null
}

export async function lookupOpenRouterModel(key: string, model: string, fetchImpl: typeof fetch = fetch): Promise<ModelLookupState> {
  if (confirmedOpenRouterModel?.model === model && Date.now() - confirmedOpenRouterModel.at < 600_000) return 'listed'
  try {
    const response = await fetchImpl('https://openrouter.ai/api/v1/models', {
      headers: { Authorization: `Bearer ${key}` },
    })
    if (response.status === 401 || response.status === 403) return 'unauthorized'
    if (!response.ok) return 'unreachable'
    const body = (await response.json()) as { data?: Array<{ id?: string }> }
    const listed = (body.data ?? []).some((item) => item.id === model)
    if (listed) confirmedOpenRouterModel = { model, at: Date.now() }
    return listed ? 'listed' : 'missing'
  } catch {
    return 'unreachable'
  }
}

export function agentKeySource(): 'OPENAI_API_KEY' | 'OPEN_AI_API_KEY' | 'none' {
  if (process.env.OPENAI_API_KEY?.trim()) return 'OPENAI_API_KEY'
  if (env.OPEN_AI_API_KEY?.trim()) return 'OPEN_AI_API_KEY'
  return 'none'
}

function agentKey() {
  return process.env.OPENAI_API_KEY?.trim() || env.OPEN_AI_API_KEY?.trim() || ''
}

export function agentKeyPresent() {
  return agentKey().length > 0
}

export function imageClient(timeoutMs: number) {
  const key = agentKey()
  if (!key) return null
  return new OpenAI({ apiKey: key, timeout: timeoutMs, maxRetries: 0 })
}

function systemPrompt(input: {
  published: Array<{ publicCode: string; name: string; domain: string }>
  musicIds: readonly string[]
  appliedSummary?: string
}) {
  const codes = input.published.map((sigil) => `${sigil.publicCode} (${sigil.domain}: ${sigil.name})`).join('; ')
  return [
    'You compose a RAYD8 Prime session. Prime is an intention-based audiovisual experience.',
    'Do not claim healing, cures, clinical proof, or guaranteed medical, financial, or other outcomes.',
    'Call the body figure Your Appearance. Do not use the word homunculus.',
    'Do not start, save, publish, approve, or reset the playback clock. Return one JSON object only.',
    'Original Image Glyphs for the honeycomb are chosen from the RAYD8 image library by the catalog tool. Do not invent a glyph file name. Assumption sigil codes are not Image Glyphs.',
    'Conversation history is context. When an applied session is included, that session wins over earlier messages.',
    'Change only what the latest request asks for. Do not invent a sigil code or a medical scanner.',
    input.appliedSummary ? `Applied session, which is authoritative: ${input.appliedSummary}` : '',
    'Use only these published sigil codes: ' + (codes || 'none'),
    'Approved music, and only these ids: ' + (input.musicIds.map((id) => {
      const track = PRIME_MUSIC_TRACKS.find((entry) => entry.id === id)
      return track ? `${track.name} = ${id}` : id
    }).join('; ') || 'none') + '. Do not invent a music id. Do not request or include an uploaded face photograph.',
    `Duration minutes ${PRIME_CAPABILITIES.durationMinutes.min}-${PRIME_CAPABILITIES.durationMinutes.max}.`,
    `Rotation seconds: ${PRIME_CAPABILITIES.rotationSeconds.join(', ')}.`,
    `Amplification ${PRIME_CAPABILITIES.amplification.min}-${PRIME_CAPABILITIES.amplification.max}.`,
    `Audio modes: music, cymatics, both. Cymatics are silent visuals. Music uses an approved track. Both plays music with the silent pattern. No cymatic tones are synthesized.`,
    `Formulas: ${FREQUENCY_FORMULAS.join(', ')}. Palette colors: ${SPECTRAL_IDS.join(', ')}. Avatar: male or female.`,
    `JSON keys you may return: title, durationMinutes, rotationSeconds, playlists, musicId, audioMode, outputProfile, spectralPalette, outlineWidth, cymaticsEnabled, formula, ${PRIME_CELLULAR_FLOW_ENABLED ? 'fibonacciOpacity, ' : ''}avatar, borderColor, explanations, answers.`,
    PRIME_CELLULAR_FLOW_ENABLED ? '' : 'Cellular flow is disabled. Do not enable it, change its intensity, or describe it as active.',
    'explanations has assumptions, sigils, colors, audio, and duration. playlists has physical, emotional, mental, and causal arrays of {sigilCode, amplification}.',
    'answers records only what the user stated: intention, approach as surface, deep, balanced, or prime-decide, physical, emotional, mental, causal, intensity from 1 to 8, audioMode as music, cymatics, or both, and durationMinutes.',
    'Gentle means intensity 3. Do not invent glyph-interval presets. Do not change the Fibonacci sequence. Volume can be 0. There is no separate mute mode.',
    'Unavailable: ' + getPrimeCapabilities().filter((entry) => entry.availability !== 'supported').map((entry) => entry.id).join(', ') + '.',
  ].filter(Boolean).join(' ')
}

function asString(value: unknown) {
  return typeof value === 'string' ? value : undefined
}

function asNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function playlistItems(value: unknown) {
  if (!Array.isArray(value)) {
    return []
  }
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') {
      return []
    }
    const record = item as { sigilCode?: unknown; amplification?: unknown }
    if (typeof record.sigilCode !== 'string') {
      return []
    }
    const amplification = typeof record.amplification === 'number' ? record.amplification : 4
    return [{ sigilCode: record.sigilCode.slice(0, 64), amplification }]
  })
}

function parseAnswers(value: unknown): ProposalDraft['answers'] {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  const approach = asString(record.approach)
  const audioMode = asString(record.audioMode)
  return {
    intention: asString(record.intention)?.slice(0, 280),
    approach: approach === 'surface' || approach === 'deep' || approach === 'balanced' || approach === 'prime-decide' ? approach : undefined,
    physical: asString(record.physical)?.slice(0, 80),
    emotional: asString(record.emotional)?.slice(0, 80),
    mental: asString(record.mental)?.slice(0, 80),
    causal: asString(record.causal)?.slice(0, 80),
    intensity: asNumber(record.intensity),
    audioMode: audioMode === 'music' || audioMode === 'cymatics' || audioMode === 'both' ? audioMode : undefined,
    durationMinutes: asNumber(record.durationMinutes),
  }
}

export function parseAgentContent(content: string): ProposalDraft | null {
  return parseDraft(content)
}

export function extractJsonObject(content: string) {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const raw = (fenced?.[1] ?? content).trim()
  const start = raw.indexOf('{')
  if (start < 0) {
    throw new SyntaxError('No JSON object')
  }
  let depth = 0
  let inString = false
  let escaped = false
  for (let index = start; index < raw.length; index += 1) {
    const char = raw[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') inString = true
    else if (char === '{') depth += 1
    else if (char === '}') {
      depth -= 1
      if (depth === 0) return raw.slice(start, index + 1)
    }
  }
  throw new SyntaxError('Unbalanced JSON object')
}

function parseDraft(content: string): ProposalDraft | null {
  const parsed = JSON.parse(extractJsonObject(content)) as Record<string, unknown>
  const explanations = parsed.explanations
  const explanationRecord =
    explanations && typeof explanations === 'object' ? (explanations as Record<string, unknown>) : null
  const playlists = parsed.playlists
  const playlistRecord = playlists && typeof playlists === 'object' ? (playlists as Record<string, unknown>) : null
  const audioMode = asString(parsed.audioMode)
  const outputProfile = asString(parsed.outputProfile)
  const formula = asString(parsed.formula)
  const draft: ProposalDraft = {
    title: asString(parsed.title),
    durationMinutes: asNumber(parsed.durationMinutes),
    rotationSeconds: asNumber(parsed.rotationSeconds),
    musicId: parsed.musicId === null ? null : asString(parsed.musicId),
    audioMode: audioMode === 'music' || audioMode === 'cymatics' || audioMode === 'both' ? audioMode : undefined,
    outputProfile: OUTPUT_PROFILES.find((profile) => profile === outputProfile),
    spectralPalette: Array.isArray(parsed.spectralPalette)
      ? parsed.spectralPalette.filter((value): value is string => typeof value === 'string')
      : undefined,
    outlineWidth: asNumber(parsed.outlineWidth),
    cymaticsEnabled: typeof parsed.cymaticsEnabled === 'boolean' ? parsed.cymaticsEnabled : undefined,
    formula: FREQUENCY_FORMULAS.find((entry) => entry === formula),
    fibonacciOpacity: asNumber(parsed.fibonacciOpacity),
    avatar: parsed.avatar === 'male' || parsed.avatar === 'female' ? parsed.avatar : undefined,
    borderColor: asString(parsed.borderColor),
    answers: parseAnswers(parsed.answers),
    explanations: explanationRecord
      ? {
          assumptions: asString(explanationRecord.assumptions) ?? '',
          sigils: asString(explanationRecord.sigils) ?? '',
          colors: asString(explanationRecord.colors) ?? '',
          audio: asString(explanationRecord.audio) ?? '',
          duration: asString(explanationRecord.duration) ?? '',
        }
      : undefined,
    playlists: playlistRecord
      ? {
          physical: playlistItems(playlistRecord.physical),
          emotional: playlistItems(playlistRecord.emotional),
          mental: playlistItems(playlistRecord.mental),
          causal: playlistItems(playlistRecord.causal),
        }
      : undefined,
  }
  return draft
}

type AgentCompletion = {
  model?: string
  usage?: unknown
  choices?: Array<{
    finish_reason?: string
    message?: { content?: string | null; reasoning_content?: string; refusal?: string | null }
  }>
}

export async function completeAgentDraft(
  input: {
    intention: string
    published: Array<{ publicCode: string; name: string; domain: string }>
    musicIds: readonly string[]
    requestId: string
    messages?: Array<{ role: 'user' | 'assistant'; content: string }>
    appliedSummary?: string
  },
  deps?: {
    provider?: 'openrouter' | 'openai'
    model?: string
    key?: string
    fetchImpl?: typeof fetch
    complete?: (request: { model: string }) => Promise<AgentCompletion>
  },
): Promise<{ draft: ProposalDraft | null; diagnostics: AgentTurnDiagnostics }> {
  const started = Date.now()
  const provider = deps?.provider ?? primeAiProvider()
  const model = deps?.model ?? primeAiModel()
  const key = deps && 'key' in deps ? (deps.key ?? '') : provider === 'openai' ? agentKey() : openRouterKey()
  const failed = (reason: AgentFallbackReason, validationStatus: AgentTurnDiagnostics['validationStatus'] = 'skipped') => ({
    draft: null,
    diagnostics: diagnostics({
      model,
      provider,
      executionMode: 'deterministic_fallback' as const,
      fallbackReason: reason,
      validationStatus,
      started,
      requestId: input.requestId,
    }),
  })
  if (!key) return failed('missing_key')
  if (provider === 'openrouter' && model !== DEEPSEEK_FLASH_MODEL) return failed('model_unavailable')
  if (provider === 'openai' && model !== GPT5_MINI_MODEL) return failed('model_unavailable')
  if (provider === 'openrouter') {
    const listed = await lookupOpenRouterModel(key, model, deps?.fetchImpl)
    if (listed === 'missing') return failed('model_unavailable')
    if (listed === 'unauthorized') return failed('authentication_rejected')
    if (listed === 'unreachable') return failed('unreachable')
  }
  const history = (input.messages ?? [])
    .slice(-12)
    .map((message) => ({ role: message.role, content: message.content.slice(0, 500) }))
  const messages = [
    { role: 'system' as const, content: systemPrompt(input) },
    ...(history.length > 0 ? history : [{ role: 'user' as const, content: input.intention.slice(0, 500) }]),
  ]
  try {
    const client = new OpenAI({
      apiKey: key,
      baseURL: provider === 'openrouter' ? 'https://openrouter.ai/api/v1' : undefined,
      timeout: MODEL_TIMEOUT_MS,
      maxRetries: 0,
      defaultHeaders: provider === 'openrouter' ? { 'HTTP-Referer': env.APP_URL, 'X-Title': 'RAYD8 Prime' } : undefined,
    })
    const request = provider === 'openai'
      ? {
          model,
          max_completion_tokens: MAX_COMPLETION_TOKENS,
          reasoning_effort: 'low' as const,
          response_format: { type: 'json_object' as const },
          messages,
        }
      : {
          model,
          max_tokens: 2000,
          response_format: { type: 'json_object' as const },
          reasoning: { effort: 'none' as const },
          messages,
        }
    const response: AgentCompletion = deps?.complete
      ? await deps.complete({ model })
      : ((await client.chat.completions.create(request as never)) as AgentCompletion)
    if (response.model && response.model !== model) {
      return {
        draft: null,
        diagnostics: diagnostics({
          model: response.model,
          provider,
          executionMode: 'deterministic_fallback',
          fallbackReason: 'model_unavailable',
          validationStatus: 'invalid',
          started,
          requestId: input.requestId,
        }),
      }
    }
    const choice = response.choices?.[0]
    const message = choice?.message
    const content = message?.content
    if (process.env.PRIME_AI_DEBUG === '1') {
      const prefix = (content ?? '').slice(0, 220).replace(/sk-[A-Za-z0-9_-]+/g, '[redacted]')
      console.log(JSON.stringify({
        debug: 'content',
        finish: choice?.finish_reason,
        length: content?.length ?? 0,
        prefix,
        reasoningLength: message?.reasoning_content?.length ?? 0,
        messageKeys: message ? Object.keys(message) : [],
        usage: response.usage ?? null,
      }))
    }
    if (!content) return failed('empty_reply', 'invalid')
    try {
      return {
        draft: parseDraft(content),
        diagnostics: diagnostics({
          model,
          provider,
          executionMode: 'live_ai',
          fallbackReason: null,
          validationStatus: 'skipped',
          started,
          requestId: input.requestId,
        }),
      }
    } catch {
      return failed('invalid_json', 'invalid')
    }
  } catch (error) {
    return failed(classifyAgentFailure(error))
  }
}
