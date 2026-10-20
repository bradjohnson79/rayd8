import OpenAI from 'openai'
import { env } from '../../../env.js'
import { FREQUENCY_FORMULAS, OUTPUT_PROFILES } from './audio.js'
import { SPECTRAL_IDS } from './palette.js'
import { PRIME_AGENT_MODEL, PRIME_CAPABILITIES, type ProposalDraft } from './propose.js'

const MAX_COMPLETION_TOKENS = 1200

function agentKey() {
  return env.OPEN_AI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim() || ''
}

export function agentKeyPresent() {
  return agentKey().length > 0
}

function systemPrompt(input: {
  published: Array<{ publicCode: string; name: string; domain: string }>
  musicIds: readonly string[]
}) {
  const codes = input.published.map((sigil) => `${sigil.publicCode} (${sigil.domain}: ${sigil.name})`).join('; ')
  return [
    'You compose a RAYD8 Prime session. Prime is an intention-based audiovisual experience.',
    'Do not claim healing, cures, clinical proof, or guaranteed results.',
    'Do not start, save, publish, or approve anything. Return JSON only.',
    'Use only these published sigil codes: ' + (codes || 'none'),
    'Approved music ids: ' + (input.musicIds.join(', ') || 'none'),
    `Duration minutes ${PRIME_CAPABILITIES.durationMinutes.min}-${PRIME_CAPABILITIES.durationMinutes.max}.`,
    `Rotation seconds: ${PRIME_CAPABILITIES.rotationSeconds.join(', ')}.`,
    `Amplification ${PRIME_CAPABILITIES.amplification.min}-${PRIME_CAPABILITIES.amplification.max}.`,
    `Audio modes: music, cymatics, both. Output profiles: ${OUTPUT_PROFILES.join(', ')}.`,
    `Formulas: ${FREQUENCY_FORMULAS.join(', ')}. Palette colors: ${SPECTRAL_IDS.join(', ')}. Avatar: male or female.`,
    'JSON keys you may return: title, durationMinutes, rotationSeconds, playlists, musicId, audioMode, outputProfile, spectralPalette, outlineWidth, cymaticsEnabled, formula, fibonacciOpacity, avatar, borderColor, explanations, answers.',
    'explanations has assumptions, sigils, colors, audio, and duration. playlists has physical, emotional, mental, and causal arrays of {sigilCode, amplification}.',
    'answers records only what the user stated: intention, approach as surface, deep, balanced, or prime-decide, physical, emotional, mental, causal, intensity from 1 to 8, audioMode as music, cymatics, or both, and durationMinutes.',
    'Gentle means intensity 3. Do not invent glyph-interval presets. Do not change the Fibonacci sequence. There is no mute mode.',
  ].join(' ')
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

function parseDraft(content: string): ProposalDraft | null {
  const parsed = JSON.parse(content) as Record<string, unknown>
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

export async function completeAgentDraft(input: {
  intention: string
  published: Array<{ publicCode: string; name: string; domain: string }>
  musicIds: readonly string[]
}): Promise<{ draft: ProposalDraft | null; live: boolean; notice: string | null }> {
  const key = agentKey()
  if (!key) {
    return {
      draft: null,
      live: false,
      notice: 'The model is offline. This proposal uses published sigils directly.',
    }
  }

  const client = new OpenAI({ apiKey: key, timeout: 12_000, maxRetries: 0 })
  try {
    const response = await client.chat.completions.create({
      model: PRIME_AGENT_MODEL,
      max_completion_tokens: MAX_COMPLETION_TOKENS,
      reasoning_effort: 'low',
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt(input) },
        { role: 'user', content: input.intention.slice(0, 500) },
      ],
    })
    const content = response.choices[0]?.message?.content
    if (!content) {
      return {
        draft: null,
        live: true,
        notice: 'The model returned an empty reply. Published sigils were used instead.',
      }
    }
    return { draft: parseDraft(content), live: true, notice: null }
  } catch {
    return {
      draft: null,
      live: false,
      notice: 'The model could not be reached. Published sigils were used instead.',
    }
  }
}
