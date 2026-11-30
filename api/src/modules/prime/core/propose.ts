import { claimLanguageIssues, type PilotSigil } from './catalog.js'
import { PRIME_CELLULAR_FLOW_ENABLED } from './cellularFlow.js'
import { FREQUENCY_FORMULAS, MUSIC_GAIN_MAX, OUTPUT_PROFILES } from './audio.js'
import { ATMOSPHERE_PALETTES, SPECTRAL_IDS } from './palette.js'
import { createDefaultPrescription, primePrescriptionSchema, type PrimePrescription } from './prescription.js'
import { IMAGE_GLYPH_CATALOG } from './artworkSeparation.js'
import { retrieveImageGlyphs } from './imageGlyphIndex.js'
import { explicitDomains, retrieveSigils, type RetrievalHit } from './retrieval.js'
import { answersFromMessage } from './sessionCompose.js'

export const GPT5_MINI_MODEL = 'gpt-5-mini'
export const DEEPSEEK_FLASH_MODEL = 'deepseek/deepseek-v4.1-flash-1017'
export const PRIME_AGENT_MODEL = DEEPSEEK_FLASH_MODEL

export interface PrimeCapabilities {
  fibonacciCycleSeconds: 1216
  rotationSeconds: number[]
  amplification: { min: 1; max: 8 }
  audio: { gainMax: number; bassResonanceMax: 0.6; reverbMax: 0.35; bassFloorHz: 40 }
  durationMinutes: { min: 5; max: 120 }
  appliesSession: false
  publishesSigils: false
  generatesImages: false
}

export const PRIME_CAPABILITIES: PrimeCapabilities = {
  fibonacciCycleSeconds: 1216,
  rotationSeconds: [15, 30, 60, 90],
  amplification: { min: 1, max: 8 },
  audio: { gainMax: MUSIC_GAIN_MAX, bassResonanceMax: 0.6, reverbMax: 0.35, bassFloorHz: 40 },
  durationMinutes: { min: 5, max: 120 },
  appliesSession: false,
  publishesSigils: false,
  generatesImages: false,
}

export interface ProposalExplanations {
  assumptions: string
  sigils: string
  colors: string
  audio: string
  duration: string
}

export interface ProposalDraft {
  title?: string
  explanation?: string
  explanations?: Partial<ProposalExplanations>
  durationMinutes?: number
  rotationSeconds?: number
  playlists?: PrimePrescription['playlists']
  musicId?: string | null
  audioMode?: PrimePrescription['audio']['audioMode']
  outputProfile?: PrimePrescription['audio']['outputProfile']
  spectralPalette?: string[]
  outlineWidth?: number
  cymaticsEnabled?: boolean
  formula?: PrimePrescription['cymatics']['formula']
  fibonacciOpacity?: number
  avatar?: 'male' | 'female'
  borderColor?: string
  answers?: {
    intention?: string
    approach?: PrimePrescription['approach']
    physical?: string
    emotional?: string
    mental?: string
    causal?: string
    intensity?: number
    audioMode?: PrimePrescription['audio']['audioMode']
    durationMinutes?: number
  }
}

export interface PrimeProposal {
  model: string | null
  liveCall: boolean
  applied: false
  explanation: string
  explanations: ProposalExplanations
  gaps: string[]
  proposal: PrimePrescription | null
  selectedMusicId: string | null
  tools: {
    published: RetrievalHit[]
    capabilities: PrimeCapabilities
    musicIds: string[]
  }
}

export interface ConversationMessage {
  role: 'user' | 'assistant'
  content: string
}

function publishedOnly(catalog: PilotSigil[]) {
  return catalog.filter((sigil) => sigil.status === 'published')
}

export function searchPublishedSigils(catalog: PilotSigil[], intention: string) {
  return retrieveSigils(publishedOnly(catalog), {
    intention,
    threshold: 0.1,
    limits: { physical: 2, emotional: 2, mental: 2, causal: 2 },
  }).filter((hit) => hit.status === 'published')
}

export function listApprovedMusic(musicIds: readonly string[]) {
  return [...musicIds]
}

export function searchApprovedMusic(musicIds: readonly string[], query = '') {
  const needle = query.trim().toLowerCase()
  const ids = listApprovedMusic(musicIds)
  if (!needle) return ids
  return ids.filter((id) => id.toLowerCase().includes(needle))
}

export function validatePrimePrescription(value: unknown) {
  return primePrescriptionSchema.safeParse(value)
}

export function explainSessionConfiguration(input: {
  intention: string
  gaps: string[]
  proposal: PrimePrescription | null
  draft?: ProposalDraft | null
}) {
  return explainProposal(input)
}

function clampAmp(value: number): 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 {
  const rounded = Math.min(8, Math.max(1, Math.round(value)))
  return rounded as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
}

export function proposeFromTools(input: {
  intention: string
  catalog: PilotSigil[]
  musicIds: readonly string[]
  draft?: ProposalDraft | null
  modelUsed?: boolean
  reportedModel?: string
  basePrescription?: PrimePrescription
}): PrimeProposal {
  const published = searchPublishedSigils(input.catalog, input.intention)
  const allowed = new Set(
    input.catalog.filter((sigil) => sigil.status === 'published').map((sigil) => sigil.publicCode),
  )
  const musicIds = listApprovedMusic(input.musicIds)
  const gaps: string[] = []
  const base = input.basePrescription ?? createDefaultPrescription()
  const playlists = {
    physical: [] as PrimePrescription['playlists']['physical'],
    emotional: [] as PrimePrescription['playlists']['emotional'],
    mental: [] as PrimePrescription['playlists']['mental'],
    causal: [] as PrimePrescription['playlists']['causal'],
  }

  const requested = input.draft?.playlists
  let keptAny = false
  let requestedAny = false
  for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
    const fromDraft = requested?.[domain] ?? []
    if (fromDraft.length > 0) requestedAny = true
    const kept = fromDraft.filter((item) => {
      if (allowed.has(item.sigilCode)) {
        return true
      }
      gaps.push(`${item.sigilCode} is not a published sigil.`)
      return false
    })
    if (kept.length > 0) {
      keptAny = true
      playlists[domain] = kept.map((item) => ({ sigilCode: item.sigilCode, amplification: clampAmp(item.amplification) }))
      continue
    }
    if (input.basePrescription) {
      playlists[domain] = base.playlists[domain]
      continue
    }
    const hits = retrieveSigils(publishedOnly(input.catalog), {
      intention: input.intention,
      threshold: 0.2,
      limits: { [domain]: 2 },
      domains: [domain],
      requireMatch: true,
    }).filter((hit) => hit.domain === domain)
    if (hits.length === 0) {
      gaps.push(`No published ${domain} sigil matched this intention. That category stays empty.`)
      playlists[domain] = []
      continue
    }
    playlists[domain] = hits.map((hit) => ({ sigilCode: hit.publicCode, amplification: 4 as const }))
  }
  if (input.modelUsed && requestedAny && !keptAny) {
    return {
      model: input.reportedModel ?? PRIME_AGENT_MODEL,
      liveCall: true,
      applied: false,
      explanation: 'The model named sigils that are not published, so no session was composed.',
      explanations: {
        assumptions: 'The model named sigils that are not published, so no session was composed.',
        sigils: gaps.join(' '),
        colors: '',
        audio: '',
        duration: '',
      },
      gaps,
      proposal: null,
      selectedMusicId: null,
      tools: { published, capabilities: PRIME_CAPABILITIES, musicIds },
    }
  }

  const musicId = input.draft?.musicId && musicIds.includes(input.draft.musicId) ? input.draft.musicId : null
  if (input.draft?.musicId && !musicId) {
    gaps.push('The requested music id is not on the approved list.')
  }
  const rotation = input.draft?.rotationSeconds
  const rotationSeconds = rotation === 15 || rotation === 30 || rotation === 60 || rotation === 90 ? rotation : base.rotationSeconds
  const palette = spectralPalette(input.draft?.spectralPalette) ?? base.hexGrid.spectralPalette
  const audioMode = input.draft?.audioMode ?? (musicId ? 'both' : base.audio.audioMode)
  const outputProfile = OUTPUT_PROFILES.find((profile) => profile === input.draft?.outputProfile) ?? base.audio.outputProfile
  const formula = FREQUENCY_FORMULAS.find((entry) => entry === input.draft?.formula) ?? base.cymatics.formula
  const avatar = input.draft?.avatar === 'female' || input.draft?.avatar === 'male' ? input.draft.avatar : base.homunculus.avatar
  const borderColor = SPECTRAL_IDS.find((color) => color === input.draft?.borderColor) ?? base.border.color
  const outlineWidth = clampRange(input.draft?.outlineWidth, 0.5, 4, base.hexGrid.outlineWidth)
  const fibonacciOpacity = clampRange(input.draft?.fibonacciOpacity, 0, 1, base.fibonacciFlow.opacity)

  const glyphs = retrieveImageGlyphs(input.intention)
  gaps.push(...glyphs.gaps)
  const candidate = {
    ...base,
    sessionName: safeTitle(input.draft?.title) ?? base.sessionName,
    intention: input.intention.slice(0, 280),
    durationMinutes: input.draft?.durationMinutes ?? base.durationMinutes,
    rotationSeconds,
    playlists,
    homunculus: { ...base.homunculus, avatar },
    hexGrid: {
      ...base.hexGrid,
      spectralPalette: palette,
      outlineWidth,
      ...(glyphs.addressed || !input.basePrescription
        ? {
            glyphSet: IMAGE_GLYPH_CATALOG,
            glyphFocus: glyphs.focus,
            glyphPool: glyphs.pool,
            glyphRecommendation: glyphs.pool,
            glyphRecommendationFocus: glyphs.focus,
          }
        : {}),
    },
    fibonacciFlow: PRIME_CELLULAR_FLOW_ENABLED ? { ...base.fibonacciFlow, opacity: fibonacciOpacity } : base.fibonacciFlow,
    cymatics: {
      ...base.cymatics,
      enabled: input.draft?.cymaticsEnabled ?? base.cymatics.enabled,
      formula,
    },
    audio: {
      ...base.audio,
      audioMode,
      outputProfile,
      frequencyFormula: formula,
      musicId: musicId ?? base.audio.musicId,
    },
    border: { ...base.border, color: borderColor },
  }
  const parsed = primePrescriptionSchema.safeParse(candidate)
  const explanations = explainProposal({
    intention: input.intention,
    gaps,
    proposal: parsed.success ? parsed.data : null,
    draft: input.draft,
    traditionNote: glyphs.traditionNote,
  })
  const explanation = explanations.assumptions

  return {
    model: input.modelUsed ? (input.reportedModel ?? PRIME_AGENT_MODEL) : null,
    liveCall: input.modelUsed === true,
    applied: false,
    explanation,
    explanations,
    gaps,
    proposal: parsed.success ? parsed.data : null,
    selectedMusicId: musicId,
    tools: { published, capabilities: PRIME_CAPABILITIES, musicIds },
  }
}

function clampRange(value: number | undefined, min: number, max: number, fallback: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback
  }
  return Math.min(max, Math.max(min, value))
}

function spectralPalette(values: string[] | undefined) {
  if (!values || values.length === 0) {
    return null
  }
  const palette = values.filter((value): value is (typeof SPECTRAL_IDS)[number] =>
    (SPECTRAL_IDS as readonly string[]).includes(value),
  )
  return palette.length > 0 ? palette.slice(0, 12) : null
}

function safeTitle(value: string | undefined) {
  const title = value?.replace(/\s+/g, ' ').trim().slice(0, 80)
  if (!title || claimLanguageIssues(title).length > 0) {
    return null
  }
  return title
}

function safeSentence(value: string | undefined, fallback: string) {
  if (!value || claimLanguageIssues(value).length > 0) {
    return fallback
  }
  const cleaned = value.replace(/\s+/g, ' ').trim().slice(0, 400)
  return cleaned.length > 12 ? cleaned : fallback
}

function explainProposal(input: {
  intention: string
  gaps: string[]
  proposal: PrimePrescription | null
  draft?: ProposalDraft | null
  traditionNote?: string | null
}): ProposalExplanations {
  const intention = input.intention.replace(/\s+/g, ' ').trim().slice(0, 160)
  const domains = explicitDomains(intention)
  const domainText = domains.length > 0 ? domains.join(', ') : 'the four assumption domains'
  const codes = input.proposal
    ? Object.values(input.proposal.playlists).flat().map((item) => item.sigilCode)
    : []
  const palette = input.proposal?.hexGrid.spectralPalette.join(', ') ?? ATMOSPHERE_PALETTES.balancing.join(', ')
  const baseAssumptions = safeSentence(
    input.draft?.explanations?.assumptions,
    `“${intention || 'This request'}” is read as an intention for ${domainText}. Prime plays it as an audiovisual session.`,
  )
  const assumptions = input.traditionNote
    ? `${baseAssumptions} ${input.traditionNote}`.slice(0, 500)
    : baseAssumptions
  const sigils = safeSentence(
    input.draft?.explanations?.sigils,
    codes.length > 0
      ? `Published sigils ${[...new Set(codes)].join(', ')} matched that intention. Unpublished names stay out.`
      : 'No published match was added, so the current published defaults remain.',
  )
  return {
    assumptions,
    sigils: input.gaps.length > 0 ? `${sigils} ${input.gaps.join(' ')}`.slice(0, 500) : sigils,
    colors: safeSentence(
      input.draft?.explanations?.colors,
      `The stage palette is ${palette}, with the outline thickness the renderer already draws.`,
    ),
    audio: safeSentence(
      input.draft?.explanations?.audio,
      `Audio mode is ${input.proposal?.audio.audioMode ?? 'cymatics'}. Music can only use an approved track.`,
    ),
    duration: safeSentence(
      input.draft?.explanations?.duration,
      input.proposal?.durationInfinite
        ? `The session stays on until you end it, rotating every ${input.proposal.rotationSeconds} seconds on the session clock.`
        : `${input.proposal?.durationMinutes ?? 15} minutes, rotating every ${input.proposal?.rotationSeconds ?? 30} seconds on the session clock.`,
    ),
  }
}

export function intentionIsSpecific(intention: string) {
  return intention.trim().length >= 12 && explicitDomains(intention).length > 0
}

export const FOLLOW_UP_PROMPT =
  'Which of these matters most right now: physical ease, emotional balance, mental clarity, or a fortunate circumstance? You can name more than one.'

export function latestUserText(messages: ConversationMessage[]) {
  return [...messages].reverse().find((message) => message.role === 'user')?.content?.trim() ?? ''
}

export function buildConversationTurn(input: {
  messages: ConversationMessage[]
  catalog: PilotSigil[]
  musicIds: readonly string[]
  draft?: ProposalDraft | null
  modelUsed?: boolean
  reportedModel?: string
  basePrescription?: PrimePrescription
}): PrimeProposal & { followUp: string | null; notice: string | null; answers: NonNullable<ProposalDraft['answers']> } {
  const intention = latestUserText(input.messages).slice(0, 500)
  const userTurns = input.messages.filter((message) => message.role === 'user').length
  if (intention.length < 3) {
    const empty = proposeFromTools({
      intention: 'calm focus',
      catalog: input.catalog,
      musicIds: input.musicIds,
    })
    return {
      ...empty,
      answers: turnAnswers(intention, null),
      proposal: null,
      followUp: FOLLOW_UP_PROMPT,
      notice: 'Add a short intention before asking for a session.',
    }
  }
  if (userTurns < 2 && !intentionIsSpecific(intention) && !/create my|create session/i.test(intention)) {
    const held = proposeFromTools({
      intention,
      catalog: input.catalog,
      musicIds: input.musicIds,
    })
    return { ...held, answers: turnAnswers(intention, input.draft), proposal: null, followUp: FOLLOW_UP_PROMPT, notice: null }
  }
  const proposal = proposeFromTools({
    intention,
    catalog: input.catalog,
    musicIds: input.musicIds,
    draft: input.draft,
    modelUsed: input.modelUsed,
    reportedModel: input.reportedModel,
    basePrescription: input.basePrescription,
  })
  return {
    ...proposal,
    answers: turnAnswers(intention, input.draft),
    followUp: null,
    notice: input.modelUsed ? null : 'The proposal uses published sigils directly.',
  }
}

function turnAnswers(intention: string, draft?: ProposalDraft | null): NonNullable<ProposalDraft['answers']> {
  if (draft?.answers) return draft.answers
  const heard = answersFromMessage(intention)
  return {
    intention: heard.intention,
    approach: heard.approach,
    physical: heard.physical?.join(' '),
    emotional: heard.emotional?.join(' '),
    mental: heard.mental?.join(' '),
    causal: heard.causal?.join(' '),
    intensity: heard.intensity,
    audioMode: heard.audioMode,
    durationMinutes: heard.durationMinutes,
  }
}

const recentByUser = new Map<string, number[]>()

export function allowProposalRequest(userId: string, now = Date.now(), limit = 10) {
  const windowStart = now - 60_000
  const recent = (recentByUser.get(userId) ?? []).filter((stamp) => stamp > windowStart)
  if (recent.length >= limit) {
    recentByUser.set(userId, recent)
    return false
  }
  recent.push(now)
  recentByUser.set(userId, recent)
  return true
}

export { randomPrescription } from './sessionCompose.js'
export function resetProposalLimits() {
  recentByUser.clear()
}
