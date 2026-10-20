import type { PilotSigil } from './catalog.js'
import { ATMOSPHERE_PALETTES } from './palette.js'
import { createDefaultPrescription, primePrescriptionSchema, type PrimePrescription } from './prescription.js'
import { explicitDomains, retrieveSigils } from './retrieval.js'

export interface ComposerAnswers {
  intention?: string
  approach?: PrimePrescription['approach']
  physical?: string[]
  emotional?: string[]
  mental?: string[]
  causal?: string[]
  intensity?: number
  audioMode?: PrimePrescription['audio']['audioMode']
  durationMinutes?: number
  skipped: string[]
}

const DURATIONS = [15, 30, 45, 60, 90] as const
const ROTATIONS = [15, 30, 60, 90] as const

function hashSeed(seed: string) {
  let hash = 2166136261
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function mulberry32(seed: number) {
  let state = seed || 1
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let next = state
    next = Math.imul(next ^ (next >>> 15), next | 1)
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61)
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(random: () => number, values: readonly T[]) {
  return values[Math.floor(random() * values.length)]!
}

export function applyApproach(prescription: PrimePrescription, approach: PrimePrescription['approach']): PrimePrescription {
  const next = structuredClone(prescription)
  next.approach = approach
  if (approach === 'surface') {
    next.hexGrid.spectralPalette = [...ATMOSPHERE_PALETTES.enhancement]
    next.hexGrid.outlineWidth = 2
    next.hexGrid.borderEffect = { ...next.hexGrid.borderEffect, effect: 'gentle-pulse', intensity: 0.7, color: 'gold' }
    next.assumptionFrames = { ...next.assumptionFrames, effect: 'gentle-pulse', color: 'gold', intensity: 0.7 }
    next.cymatics.formula = 'demo-rise'
    next.audio.frequencyFormula = 'demo-rise'
    next.audio.cymaticGain = 0.22
    next.rotationSeconds = 15
    next.homunculus.aura = { ...next.homunculus.aura, effect: 'gentle-pulse', intensity: 0.7, color: 'gold' }
  } else if (approach === 'deep') {
    next.hexGrid.spectralPalette = [...ATMOSPHERE_PALETTES.cleansing]
    next.hexGrid.outlineWidth = 1
    next.hexGrid.borderEffect = { ...next.hexGrid.borderEffect, effect: 'color-cycle', intensity: 0.35, color: 'violet', pulseMs: 4800 }
    next.assumptionFrames = { ...next.assumptionFrames, effect: 'color-cycle', color: 'violet', intensity: 0.4, pulseMs: 4800 }
    next.cymatics.formula = 'demo-warm'
    next.audio.frequencyFormula = 'demo-warm'
    next.audio.cymaticGain = 0.08
    next.rotationSeconds = 90
    next.homunculus.aura = { ...next.homunculus.aura, effect: 'gentle-pulse', intensity: 0.3, color: 'violet' }
  } else {
    next.hexGrid.spectralPalette = [...ATMOSPHERE_PALETTES.balancing]
    next.audio.cymaticGain = 0.12
    next.rotationSeconds = 30
    next.homunculus.aura = { ...next.homunculus.aura, effect: 'gentle-pulse', intensity: 0.45, color: 'violet' }
  }
  return primePrescriptionSchema.parse(next)
}

export function answersFromMessage(text: string): Partial<ComposerAnswers> {
  const lower = text.toLowerCase()
  const answers: Partial<ComposerAnswers> = {}
  const domains = explicitDomains(text)
  if (domains.includes('physical')) answers.physical = ['vitality']
  if (domains.includes('emotional')) answers.emotional = ['peace']
  if (domains.includes('mental')) answers.mental = ['clarity']
  if (domains.includes('causal')) answers.causal = ['prosperity']
  const minutes = /(\d+)\s*-?\s*(min|minute)/i.exec(text)
  if (minutes) {
    const value = Number(minutes[1])
    if (value >= 5 && value <= 120) answers.durationMinutes = value
  }
  if (/\bmusic\b/.test(lower) && /\bcymatics\b/.test(lower)) answers.audioMode = 'both'
  else if (/\bmusic\b/.test(lower)) answers.audioMode = 'music'
  else if (/\bcymatics\b/.test(lower)) answers.audioMode = 'cymatics'
  if (/surface/.test(lower)) answers.approach = 'surface'
  else if (/deep/.test(lower)) answers.approach = 'deep'
  else if (/balanced/.test(lower)) answers.approach = 'balanced'
  if (/gentle|calm|softer|quieter/.test(lower)) answers.intensity = 3
  else if (/strong|intense|bold/.test(lower)) answers.intensity = 6
  if (text.trim().length >= 12) answers.intention = text.trim().slice(0, 280)
  return answers
}

export const GUIDE_TOPICS = ['intention', 'approach', 'physical', 'emotional', 'mental', 'causal', 'intensity', 'audio', 'duration'] as const

export function nextGuideTopic(answers: ComposerAnswers) {
  return (
    GUIDE_TOPICS.find((topic) => {
      if (answers.skipped.includes(topic)) return false
      if (topic === 'intention') return !answers.intention?.trim()
      if (topic === 'approach') return !answers.approach
      if (topic === 'physical') return !answers.physical?.length
      if (topic === 'emotional') return !answers.emotional?.length
      if (topic === 'mental') return !answers.mental?.length
      if (topic === 'causal') return !answers.causal?.length
      if (topic === 'intensity') return answers.intensity == null
      if (topic === 'audio') return !answers.audioMode
      return answers.durationMinutes == null
    }) ?? null
  )
}

function publishedFor(catalog: PilotSigil[], domain: keyof PrimePrescription['playlists'], intention: string) {
  const hits = retrieveSigils(
    catalog.filter((sigil) => sigil.status === 'published'),
    { intention, threshold: 0.05, limits: { [domain]: 2 } },
  ).filter((hit) => hit.domain === domain && hit.status === 'published')
  return hits
}

export function prescriptionFromAnswers(answers: ComposerAnswers, catalog: PilotSigil[]) {
  const approach = answers.approach === 'prime-decide' || !answers.approach ? 'balanced' : answers.approach
  let next = applyApproach(createDefaultPrescription(), approach)
  if (answers.approach) next.approach = answers.approach
  const notes = [answers.intention, ...(answers.physical ?? []), ...(answers.emotional ?? []), ...(answers.mental ?? []), ...(answers.causal ?? [])]
    .filter(Boolean)
    .join(' ')
  if (notes.trim()) next.intention = notes.trim().slice(0, 280)
  if (answers.durationMinutes) next.durationMinutes = Math.min(120, Math.max(5, Math.round(answers.durationMinutes)))
  if (answers.audioMode) next.audio.audioMode = answers.audioMode
  const intensity = answers.intensity == null ? null : (Math.min(8, Math.max(1, Math.round(answers.intensity))) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8)
  const gaps: string[] = []
  for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
    const words = answers[domain]
    if (!words || words.length === 0) {
      if (intensity != null) {
        next.playlists[domain] = next.playlists[domain].map((item) => ({ ...item, amplification: intensity }))
      }
      continue
    }
    const hits = publishedFor(catalog, domain, words.join(' '))
    if (hits.length === 0) {
      gaps.push(`No published ${domain} sigil matched ${words.join(', ')}. That frame keeps its current playlist.`)
      continue
    }
    next.playlists[domain] = hits.map((hit) => ({ sigilCode: hit.publicCode, amplification: intensity ?? next.playlists[domain][0]?.amplification ?? 4 }))
  }
  next = primePrescriptionSchema.parse(next)
  return { prescription: next, gaps }
}

export function randomPrescription(seed: string, catalog: PilotSigil[]) {
  const random = mulberry32(hashSeed(seed))
  const published = catalog.filter((sigil) => sigil.status === 'published')
  const base = applyApproach(createDefaultPrescription(), pick(random, ['surface', 'deep', 'balanced'] as const))
  const durationMinutes = pick(random, DURATIONS)
  const rotationSeconds = pick(random, ROTATIONS)
  const audioMode = pick(random, ['cymatics', 'music', 'both'] as const)
  const formula = pick(random, ['demo-still', 'demo-rise', 'demo-warm'] as const)
  const palettes = Object.values(ATMOSPHERE_PALETTES)
  const palette = pick(random, palettes)
  const effect = pick(random, ['static', 'gentle-pulse', 'rhythmic-pulse', 'color-cycle', 'traveling'] as const)
  const auraColor = pick(random, ['violet', 'gold', 'aqua', 'blue'] as const)
  const amplification = (1 + Math.floor(random() * 8)) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
  const gaps: string[] = []
  const playlists = { ...base.playlists }
  for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
    const choices = published.filter((sigil) => sigil.domain === domain)
    if (choices.length === 0) {
      gaps.push(`No published ${domain} sigil is available. That frame keeps its current playlist.`)
      continue
    }
    const first = pick(random, choices)
    const second = choices.length > 1 ? pick(random, choices.filter((sigil) => sigil.publicCode !== first.publicCode)) : null
    playlists[domain] = [{ sigilCode: first.publicCode, amplification }]
    if (second) playlists[domain].push({ sigilCode: second.publicCode, amplification })
  }
  const prescription = primePrescriptionSchema.parse({
    ...base,
    sessionName: 'Random session',
    intention: 'A varied intention-based audiovisual session.',
    randomSeed: seed.slice(0, 40),
    durationMinutes,
    rotationSeconds,
    playlists,
    hexGrid: {
      ...base.hexGrid,
      spectralPalette: [...palette],
      borderEffect: { ...base.hexGrid.borderEffect, effect, intensity: 0.35 + random() * 0.5 },
    },
    cymatics: { ...base.cymatics, formula, opacity: 0.24 + random() * 0.2 },
    audio: {
      ...base.audio,
      audioMode,
      frequencyFormula: formula,
      cymaticGain: Math.min(0.3, 0.06 + random() * 0.2),
      musicGain: Math.min(0.3, 0.06 + random() * 0.16),
    },
    homunculus: {
      ...base.homunculus,
      avatar: random() > 0.5 ? 'female' : 'male',
      aura: { ...base.homunculus.aura, color: auraColor, intensity: 0.25 + random() * 0.6, effect: effect === 'traveling' ? 'gentle-pulse' : effect },
    },
  })
  return { prescription, gaps, seed }
}

const DEFERRED_KEYS = new Set(['faces', 'sequence', 'directionMode', 'outputProfile', 'spatialMode'])

export function interpretAdjustment(text: string, current: PrimePrescription) {
  const lower = text.toLowerCase()
  const patch: Record<string, unknown> = {}
  const deferred: string[] = []
  if (/blue/.test(lower) && /violet/.test(lower)) {
    patch.spectralPalette = ['blue', 'violet', 'aqua']
  } else if (/gold/.test(lower)) {
    patch.frameColor = 'gold'
  }
  if (/puls/.test(lower)) {
    patch.borderEffect = /increase|more|strong/.test(lower) ? 'rhythmic-pulse' : 'gentle-pulse'
  }
  if (/aura/.test(lower)) {
    patch.auraIntensity = /reduce|lower|gentl/.test(lower) ? Math.max(0.15, current.homunculus.aura.intensity - 0.2) : Math.min(1, current.homunculus.aura.intensity + 0.2)
  }
  if (/cymatics|audio intensity|gentler|quieter/.test(lower)) {
    patch.cymaticGain = Math.max(0.04, Number((current.audio.cymaticGain * 0.6).toFixed(3)))
  }
  if (/emotional peace|peace/.test(lower)) patch.emotionalFocus = 'peace'
  if (/confidence/.test(lower)) patch.mentalFocus = 'confidence'
  if (/face|photo|fibonacci sequence|output profile|surround/.test(lower)) {
    deferred.push('That change waits for the next session.')
  }
  return { patch, deferred }
}

export function validateLivePatch(input: {
  base: PrimePrescription
  revision: number
  expectedRevision: number
  patch: Record<string, unknown>
  catalog: PilotSigil[]
}) {
  if (input.expectedRevision !== input.revision) {
    return { ok: false as const, reason: 'This change is out of date.', deferred: [] as string[] }
  }
  const known = new Set([
    ...DEFERRED_KEYS,
    'spectralPalette',
    'borderEffect',
    'frameColor',
    'auraIntensity',
    'cymaticGain',
    'glyphIntervalMs',
    'physicalFocus',
    'emotionalFocus',
    'mentalFocus',
    'causalFocus',
    'sigilCode',
  ])
  const deferred: string[] = []
  for (const key of Object.keys(input.patch)) {
    if (DEFERRED_KEYS.has(key)) deferred.push(`${key} waits for the next session.`)
    else if (!known.has(key)) {
      return { ok: false as const, reason: 'That change is not recognized.', deferred }
    }
  }
  if (Object.keys(input.patch).every((key) => DEFERRED_KEYS.has(key))) {
    return { ok: false as const, reason: 'That change waits for the next session.', deferred }
  }
  const next = structuredClone(input.base)
  const patch = input.patch
  if (Array.isArray(patch.spectralPalette)) {
    next.hexGrid.spectralPalette = patch.spectralPalette as PrimePrescription['hexGrid']['spectralPalette']
  }
  if (typeof patch.borderEffect === 'string') {
    next.hexGrid.borderEffect = { ...next.hexGrid.borderEffect, effect: patch.borderEffect as PrimePrescription['hexGrid']['borderEffect']['effect'] }
    next.assumptionFrames = { ...next.assumptionFrames, effect: patch.borderEffect as PrimePrescription['assumptionFrames']['effect'] }
  }
  if (typeof patch.frameColor === 'string') {
    next.assumptionFrames = { ...next.assumptionFrames, color: patch.frameColor as PrimePrescription['assumptionFrames']['color'] }
  }
  if (typeof patch.auraIntensity === 'number') {
    next.homunculus.aura = { ...next.homunculus.aura, intensity: patch.auraIntensity }
  }
  if (typeof patch.cymaticGain === 'number') {
    next.audio = { ...next.audio, cymaticGain: patch.cymaticGain }
  }
  if (typeof patch.glyphIntervalMs === 'number') {
    next.hexGrid.glyphIntervalMs = patch.glyphIntervalMs
  }
  const published = new Set(input.catalog.filter((sigil) => sigil.status === 'published').map((sigil) => sigil.publicCode))
  if (typeof patch.sigilCode === 'string' && !published.has(patch.sigilCode)) {
    return { ok: false as const, reason: 'A sigil in that change is not published.', deferred }
  }
  for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
    const focus = patch[`${domain}Focus`]
    if (typeof focus !== 'string') continue
    const hits = publishedFor(input.catalog, domain, focus)
    if (hits.length === 0 || hits.some((hit) => !published.has(hit.publicCode))) {
      return { ok: false as const, reason: `No published ${domain} sigil matched that request.`, deferred }
    }
    next.playlists[domain] = hits.map((hit) => ({ sigilCode: hit.publicCode, amplification: next.playlists[domain][0]?.amplification ?? 4 }))
  }
  if (Array.isArray(patch.playlists)) {
    return { ok: false as const, reason: 'Playlist changes must name a published sigil.', deferred }
  }
  const parsed = primePrescriptionSchema.safeParse(next)
  if (!parsed.success) {
    return { ok: false as const, reason: 'The change is not a valid session.', deferred }
  }
  const codes = Object.values(parsed.data.playlists).flat().map((item) => item.sigilCode)
  if (codes.some((code) => !published.has(code) && !Object.values(input.base.playlists).flat().some((item) => item.sigilCode === code))) {
    return { ok: false as const, reason: 'A sigil in that change is not published.', deferred }
  }
  return { ok: true as const, next: parsed.data, deferred }
}
