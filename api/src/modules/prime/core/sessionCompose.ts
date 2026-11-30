import { MUSIC_GAIN_MAX } from './audio.js'
import { PRIME_CELLULAR_FLOW_ENABLED } from './cellularFlow.js'
import type { PilotSigil } from './catalog.js'
import { isApprovedMusicId, musicTrackByName } from './musicCatalog.js'
import { ATMOSPHERE_PALETTES } from './palette.js'
import { createDefaultPrescription, primePrescriptionSchema, type PrimePrescription } from './prescription.js'
import { IMAGE_GLYPH_INDEX, retrieveImageGlyphs } from './imageGlyphIndex.js'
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
  durationInfinite?: boolean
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
  if (/indefinitely|no time limit|leave it on|infinite(?![\s_]radiance)/.test(lower)) answers.durationInfinite = true
  if (minutes) {
    const value = Number(minutes[1])
    if (value >= 5 && value <= 120) {
      answers.durationMinutes = value
      answers.durationInfinite = false
    }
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
      return answers.durationMinutes == null && !answers.durationInfinite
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
  const glyphs = retrieveImageGlyphs(next.intention)
  if (glyphs.addressed || next.intention.trim().length > 0) {
    next.hexGrid = {
      ...next.hexGrid,
      glyphSet: 'amrita-core',
      glyphFocus: glyphs.focus,
      glyphPool: glyphs.pool,
      glyphRecommendation: glyphs.pool,
      glyphRecommendationFocus: glyphs.focus,
    }
  }
  if (answers.durationInfinite) next.durationInfinite = true
  else if (answers.durationMinutes) {
    next.durationMinutes = Math.min(120, Math.max(5, Math.round(answers.durationMinutes)))
    next.durationInfinite = false
  }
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
      musicGain: Math.round((0.6 + random() * 0.2) * 1000) / 1000,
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

export function undoPlaybackNotice(state: { running: boolean; paused: boolean }) {
  if (!state.running) {
    return 'The last change was undone. Playback is still waiting.'
  }
  if (state.paused) {
    return 'The last change was undone. Playback stays paused.'
  }
  return 'The last change was undone. The clock stayed running.'
}

export function appliedChangeNotice(state: { running: boolean; paused: boolean }) {
  if (!state.running) {
    return 'Change applied. Playback is still waiting.'
  }
  if (state.paused) {
    return 'The change is stored. Animation and audio stay paused until Resume.'
  }
  return 'Change applied. Playback stays on this clock.'
}

function unchanged(reason: string) {
  return { patch: {} as Record<string, unknown>, deferred: [] as string[], undo: false, reason }
}

export function interpretAdjustment(text: string, current: PrimePrescription) {
  const lower = text.toLowerCase()
  const patch: Record<string, unknown> = {}
  const deferred: string[] = []
  if (/\bundo\b/.test(lower)) {
    return { patch, deferred, undo: true, reason: 'Undo restores the previous applied session. Nothing new is changed until you confirm.' }
  }
  const namedTrack = musicTrackByName(lower)
  if (namedTrack && /play|use|switch|select|soundtrack|track|music/.test(lower)) {
    patch.musicId = namedTrack.id
  }
  if (/\bunmute\b/.test(lower) && /music|volume|sound|audio/.test(lower)) {
    patch.musicGain = current.audio.musicGain > 0 ? current.audio.musicGain : 0.7
  } else if (/\bmute\b/.test(lower) && /music|volume|sound|audio/.test(lower)) {
    patch.musicGain = 0
  }
  if (/music and visuals|visuals and music/.test(lower)) {
    patch.audioMode = 'both'
    patch.cymaticsEnabled = true
  } else if (/\bneither\b/.test(lower)) {
    patch.audioMode = 'cymatics'
    patch.cymaticsEnabled = false
  } else if (/visuals only|only visuals/.test(lower)) {
    patch.audioMode = 'cymatics'
    patch.cymaticsEnabled = true
  } else if (/music only|only music/.test(lower)) {
    patch.audioMode = 'music'
    patch.cymaticsEnabled = false
  }
  if (/loop (the )?(music|track|soundtrack)/.test(lower) || /(music|track|soundtrack) (should )?loop/.test(lower)) {
    patch.musicLoop = !(/don'?t|do not|stop looping|no loop/.test(lower))
  }
  if (/mute|generat\w*.*(image|sigil)|publish|fibonacci sequence|reset the clock|diagnostic scanner|medical diagnostic|diagnose/.test(lower) && patch.musicGain === undefined) {
    deferred.push('That control is not available.')
    return { patch, deferred, undo: false, reason: 'That is not a supported Prime control. The running session was left unchanged.' }
  }
  const wantsWarm = /\bwarm/.test(lower)
  const wantsCool = /\bcool/.test(lower)
  if (wantsWarm && wantsCool) {
    return unchanged('Say whether the colors should be warmer or cooler. The running session was left unchanged.')
  }
  const volumeUp = /(?:louder|higher|increase|raise)(?:\s+\w+){0,3}\s+(?:music|volume)|(?:music|volume)(?:\s+\w+){0,4}\s+(?:louder|higher)/.test(lower)
  const volumeDown = /(?:lower|quieter|softer|reduce|decrease)(?:\s+\w+){0,3}\s+(?:music|volume)|(?:music|volume)(?:\s+\w+){0,4}\s+(?:quieter|lower|softer)/.test(lower)
  if (volumeUp && volumeDown) {
    return unchanged('Say whether the music should be louder or quieter. The running session was left unchanged.')
  }
  if (/visual intensity|stronger visuals|visuals stronger|softer visuals|visuals softer|brighter visuals|visuals brighter/.test(lower)) {
    return unchanged('Visual intensity stays at the applied amplification until the next session. The running session was left unchanged.')
  }
  if (/\bcolors?\b/.test(lower) && !wantsWarm && !wantsCool && !/blue/.test(lower) && !/gold/.test(lower) && !/violet/.test(lower)) {
    return unchanged('Say whether you want warmer or cooler colors. The running session was left unchanged.')
  }
  const requestedCode = lower.match(/\b(?:use|play|switch to|add)\s+([pcem]-[a-z0-9-]+)\b/)
  if (requestedCode?.[1]) {
    patch.sigilCode = requestedCode[1].toUpperCase()
  }
  if (wantsCool) {
    patch.spectralPalette = ['blue', 'aqua', 'violet']
  } else if (wantsWarm) {
    patch.spectralPalette = ['gold', 'orange', 'yellow']
  } else if (/blue/.test(lower) && /violet/.test(lower)) {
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
  if (/music/.test(lower) && /volume|lower|quieter|softer|reduce|decrease|louder|increase|raise|higher/.test(lower)) {
    const down = /lower|quieter|softer|reduce|decrease/.test(lower)
    const next = down ? current.audio.musicGain - 0.04 : current.audio.musicGain + 0.04
    patch.musicGain = Math.min(MUSIC_GAIN_MAX, Math.max(0, Number(next.toFixed(3))))
  }
  if (/help me upload|upload (my |a )?selfie|choose a selfie/.test(lower)) {
    return {
      patch,
      deferred: ['open-face-upload'],
      undo: false,
      reason: 'Open Your Appearance and choose a selfie. The running session was left unchanged.',
    }
  }
  const showFace = /show my face|show the face/.test(lower)
  const hideFace = /hide my face|hide the face/.test(lower)
  const showBody = /show (my |the )?(body|figure)/.test(lower)
  const hideBody = /hide (my |the )?(body|figure)/.test(lower)
  const wantsMale = /\b(male|man)\b/.test(lower) && /\b(body|figure|avatar|appearance)\b/.test(lower)
  const wantsFemale = /\b(female|woman)\b/.test(lower) && /\b(body|figure|avatar|appearance)\b/.test(lower)
  if ((showFace && hideFace) || (showBody && hideBody) || (wantsMale && wantsFemale)) {
    return unchanged('Say which appearance change you want. The running session was left unchanged.')
  }
  if (showFace) patch.showFace = true
  if (hideFace) patch.showFace = false
  if (showBody) patch.showBody = true
  if (hideBody) patch.showBody = false
  if (wantsMale) patch.avatar = 'male'
  if (wantsFemale) patch.avatar = 'female'
  const cymaticMention = /cymatic|pattern/.test(lower)
  if (/cymatic gain|audio gain/.test(lower)) {
    return unchanged('Cymatic tones are not played. Pattern intensity, speed, opacity, shape, and formula can change. The running session was left unchanged.')
  }
  const intensityUp = /pattern response|pattern intensity|cymatic intensity/.test(lower) && /increase|raise|more|higher|stronger/.test(lower)
  const intensityDown = /pattern response|pattern intensity|cymatic intensity/.test(lower) && /decrease|lower|less|reduce|softer|quieter/.test(lower)
  if (intensityUp && intensityDown) {
    return unchanged('Say whether the pattern intensity should be higher or lower. The running session was left unchanged.')
  }
  const speedUp = cymaticMention && /speed|movement|faster|\bfast\b/.test(lower) && /increase|raise|more|higher|faster|\bfast\b/.test(lower)
  const speedDown = cymaticMention && /speed|movement|slower|\bslow\b/.test(lower) && /decrease|lower|less|reduce|slower|\bslow\b/.test(lower)
  if (speedUp && speedDown) {
    return unchanged('Say whether the cymatic movement should be faster or slower. The running session was left unchanged.')
  }
  const opacityUp = /cymatic opacity|pattern opacity/.test(lower) && /increase|raise|more|higher/.test(lower)
  const opacityDown = /cymatic opacity|pattern opacity/.test(lower) && /decrease|lower|less|reduce/.test(lower)
  if (opacityUp && opacityDown) {
    return unchanged('Say whether the cymatic opacity should be higher or lower. The running session was left unchanged.')
  }
  const wantsCircle = /circular|circle/.test(lower) && cymaticMention
  const wantsSquare = /square/.test(lower) && cymaticMention
  if (wantsCircle && wantsSquare) {
    return unchanged('Say whether the cymatic pattern should be square or circular. The running session was left unchanged.')
  }
  if (wantsSquare) {
    return unchanged('Cymatics stay circular. The running session was left unchanged.')
  }
  const wantsSubtle = cymaticMention && /subtle/.test(lower) && !/cellular|particle|glyph/.test(lower)
  const wantsPulse = cymaticMention && /\bpuls/.test(lower)
  const wantsOscillate = cymaticMention && /oscillat/.test(lower)
  const tempoVotes = [wantsSubtle, wantsPulse, wantsOscillate].filter(Boolean).length
  if (tempoVotes > 1) {
    return unchanged('Say whether the visualizer should be subtle, pulsing, or oscillating. The running session was left unchanged.')
  }
  const wantsOn = /turn cymatics on|enable cymatics|show cymatics/.test(lower)
  const wantsOff = /turn cymatics off|disable cymatics|hide cymatics/.test(lower)
  if (wantsOn && wantsOff) {
    return unchanged('Say whether cymatics should be on or off. The running session was left unchanged.')
  }
  const namedFormula = lower.match(/\b(demo-still|demo-rise|demo-warm)\b/)?.[1]
  const spokenFormula = /\brise\b/.test(lower) && /formula|pattern/.test(lower)
    ? 'demo-rise'
    : /\bwarm\b/.test(lower) && /formula|pattern/.test(lower)
      ? 'demo-warm'
      : /\bstill\b/.test(lower) && /formula|pattern/.test(lower)
        ? 'demo-still'
        : null
  const formulaName = namedFormula ?? spokenFormula
  if (cymaticMention && !intensityUp && !intensityDown && !speedUp && !speedDown && !opacityUp && !opacityDown && !wantsCircle && !wantsSquare && !wantsOn && !wantsOff && !formulaName && tempoVotes === 0) {
    return unchanged('Say whether to change the pattern intensity, visualizer speed, opacity, shape, or formula. The running session was left unchanged.')
  }
  if (intensityUp || intensityDown) {
    const next = intensityDown ? current.cymatics.patternResponse - 0.2 : current.cymatics.patternResponse + 0.2
    patch.patternResponse = Math.min(1, Math.max(0, Number(next.toFixed(2))))
  }
  if (speedUp || speedDown) {
    const next = speedDown ? current.cymatics.motion - 0.2 : current.cymatics.motion + 0.2
    patch.cymaticMotion = Math.min(1, Math.max(0, Number(next.toFixed(2))))
  }
  if (wantsSubtle) patch.cymaticTempo = 'subtle'
  if (wantsPulse) patch.cymaticTempo = 'pulse'
  if (wantsOscillate) patch.cymaticTempo = 'oscillate'
  if (opacityUp || opacityDown) {
    const next = opacityDown ? current.cymatics.opacity - 0.04 : current.cymatics.opacity + 0.04
    patch.cymaticOpacity = Math.min(0.5, Math.max(0.2, Number(next.toFixed(2))))
  }
  if (wantsCircle) patch.cymaticGeometry = 'circle'
  if (formulaName) patch.cymaticFormula = formulaName
  if (wantsOn) patch.cymaticsEnabled = true
  if (wantsOff) patch.cymaticsEnabled = false
  if (PRIME_CELLULAR_FLOW_ENABLED && /cellular flow|particle flow/.test(lower) && /subtle|softer|gentler|calmer/.test(lower)) {
    patch.flowIntensity = 'subtle'
  } else if (PRIME_CELLULAR_FLOW_ENABLED && /cellular flow|particle flow/.test(lower) && /active|stronger|energetic/.test(lower)) {
    patch.flowIntensity = 'active'
  }
  const breathMention = /glyph breath|breathing|breathe/.test(lower)
  const stopBreath = /stop glyph breathing|turn glyph breathing off|disable glyph breathing/.test(lower)
  const startBreath = /turn glyph breathing (back )?on|enable glyph breathing|start glyph breathing/.test(lower)
  const breathSlower = breathMention && /more slowly|slower|slow the breath/.test(lower)
  const breathFaster = breathMention && /more quickly|faster|speed up the breath/.test(lower)
  const breathSubtler = breathMention && /more subtle|subtler|gentler|softer/.test(lower)
  const breathStronger = breathMention && /stronger|more pronounced|less subtle/.test(lower)
  if ((stopBreath && startBreath) || (breathSlower && breathFaster) || (breathSubtler && breathStronger)) {
    return unchanged('Say which breathing change you want. The running session was left unchanged.')
  }
  if (stopBreath) patch.glyphBreathEnabled = false
  if (startBreath) patch.glyphBreathEnabled = true
  if (breathSlower || breathFaster) {
    const cycle = current.hexGrid.glyphBreathCycleMs + (breathSlower ? 2000 : -2000)
    patch.glyphBreathCycleMs = Math.min(15000, Math.max(5000, cycle))
  }
  if (breathSubtler || breathStronger) {
    const scale = current.hexGrid.glyphBreathScale + (breathSubtler ? -0.2 : 0.2)
    patch.glyphBreathScale = Math.min(1, Math.max(0, Number(scale.toFixed(2))))
  }
  const imagery = retrieveImageGlyphs(text)
  if (imagery.addressed && (imagery.traditionNote || /imagery|image glyph|honeycomb|focus on|reduce the|more [a-z]/.test(lower))) {
    patch.glyphFocus = imagery.focus
    patch.glyphPool = imagery.pool
    patch.glyphQuery = text.slice(0, 280)
  }
  const wantsInfinite = /indefinitely|no time limit|leave (it|the session) on|infinite(?![\s_]radiance)/.test(lower)
  const minuteRequest = lower.match(/(\d+)\s*-?\s*(min|minute)/)
  if (wantsInfinite && minuteRequest) {
    return unchanged('Say whether the session should stay on or use a set number of minutes.')
  }
  if (wantsInfinite) patch.durationInfinite = true
  if (minuteRequest && /session|duration|minute/.test(lower)) {
    const minutes = Number(minuteRequest[1])
    if (minutes >= 5 && minutes <= 120) {
      patch.durationMinutes = minutes
      patch.durationInfinite = false
    }
  }
  const intervalRequest = lower.match(/every (\d+) seconds/)
  if (intervalRequest && /glyph|positions|honeycomb/.test(lower)) {
    const seconds = Number(intervalRequest[1])
    const choices = [5, 10, 15, 20, 30, 45, 60]
    const nearest = choices.reduce((best, item) => (Math.abs(item - seconds) < Math.abs(best - seconds) ? item : best))
    if (Math.abs(nearest - seconds) <= 5) patch.glyphIntervalMs = nearest * 1000
  }
  if (!patch.sigilCode && /emotional peace|\bpeace\b/.test(lower)) patch.emotionalFocus = 'peace'
  if (!patch.sigilCode && /confidence/.test(lower)) patch.mentalFocus = 'confidence'
  if (Object.keys(patch).length === 0 && /face|photo|fibonacci sequence|output profile|surround/.test(lower)) {
    deferred.push('That change waits for the next session.')
  }
  if (Object.keys(patch).length === 0) {
    const reason = deferred[0] ?? 'That is not a supported Prime control. The running session was left unchanged.'
    return { patch, deferred, undo: false, reason }
  }
  return { patch, deferred, undo: false, reason: null as string | null }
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
    'patternResponse',
    'cymaticMotion',
    'cymaticTempo',
    'cymaticOpacity',
    'cymaticGeometry',
    'cymaticFormula',
    'cymaticsEnabled',
    'musicGain',
    'musicId',
    'musicLoop',
    'audioMode',
    'glyphIntervalMs',
    'glyphBreathEnabled',
    'glyphBreathCycleMs',
    'glyphBreathScale',
    'glyphTransitionMs',
    'glyphFocus',
    'glyphPool',
    'glyphQuery',
    'durationMinutes',
    'durationInfinite',
    'flowIntensity',
    'physicalFocus',
    'emotionalFocus',
    'mentalFocus',
    'causalFocus',
    'sigilCode',
    'showFace',
    'showBody',
    'avatar',
  ])
  const deferred: string[] = []
  for (const key of Object.keys(input.patch)) {
    if (DEFERRED_KEYS.has(key)) deferred.push(`${key} waits for the next session.`)
    else if (!known.has(key)) {
      return { ok: false as const, reason: 'That change is not recognized.', deferred }
    }
  }
  if (Object.keys(input.patch).length === 0) {
    return { ok: false as const, reason: 'No supported change was found. The running session was left unchanged.', deferred }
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
  if (typeof patch.patternResponse === 'number') {
    next.cymatics = { ...next.cymatics, patternResponse: Math.min(1, Math.max(0, patch.patternResponse)) }
  }
  if (typeof patch.cymaticMotion === 'number') {
    next.cymatics = { ...next.cymatics, motion: Math.min(1, Math.max(0, patch.cymaticMotion)) }
  }
  if (patch.cymaticTempo === 'subtle' || patch.cymaticTempo === 'pulse' || patch.cymaticTempo === 'oscillate') {
    next.cymatics = { ...next.cymatics, tempo: patch.cymaticTempo }
  }
  if (typeof patch.cymaticOpacity === 'number') {
    next.cymatics = { ...next.cymatics, opacity: Math.min(0.5, Math.max(0.2, patch.cymaticOpacity)) }
  }
  if (patch.cymaticGeometry === 'square' || patch.cymaticGeometry === 'circle') {
    next.cymatics = { ...next.cymatics, geometry: 'circle' }
  }
  if (patch.cymaticFormula === 'demo-still' || patch.cymaticFormula === 'demo-rise' || patch.cymaticFormula === 'demo-warm') {
    next.cymatics = { ...next.cymatics, formula: patch.cymaticFormula }
    next.audio = { ...next.audio, frequencyFormula: patch.cymaticFormula }
  }
  if (typeof patch.cymaticsEnabled === 'boolean') {
    next.cymatics = { ...next.cymatics, enabled: patch.cymaticsEnabled }
  }
  if (typeof patch.musicGain === 'number') {
    next.audio = { ...next.audio, musicGain: Math.min(MUSIC_GAIN_MAX, Math.max(0, patch.musicGain)) }
  }
  if (patch.audioMode === 'music' || patch.audioMode === 'cymatics' || patch.audioMode === 'both') {
    next.audio = { ...next.audio, audioMode: patch.audioMode }
  }
  if (typeof patch.musicLoop === 'boolean') {
    next.audio = { ...next.audio, musicLoop: patch.musicLoop }
  }
  if (typeof patch.musicId === 'string') {
    if (!isApprovedMusicId(patch.musicId)) {
      return { ok: false as const, reason: 'That music track is not approved. The running session was left unchanged.', deferred }
    }
    next.audio = { ...next.audio, musicId: patch.musicId }
  }
  if (typeof patch.showFace === 'boolean') {
    next.homunculus = { ...next.homunculus, showFace: patch.showFace }
  }
  if (typeof patch.showBody === 'boolean') {
    next.homunculus = { ...next.homunculus, showBody: patch.showBody }
  }
  if (patch.avatar === 'male' || patch.avatar === 'female') {
    const face = next.homunculus.faces[patch.avatar]
    next.homunculus = {
      ...next.homunculus,
      avatar: patch.avatar,
      scale: face.scale,
      offsetX: face.offsetX,
      offsetY: face.offsetY,
    }
  }
  if (typeof patch.durationInfinite === 'boolean') {
    next.durationInfinite = patch.durationInfinite
  }
  if (typeof patch.durationMinutes === 'number') {
    next.durationMinutes = Math.min(120, Math.max(5, Math.round(patch.durationMinutes)))
    next.durationInfinite = false
  }
  if (typeof patch.glyphIntervalMs === 'number') {
    next.hexGrid.glyphIntervalMs = Math.min(60000, Math.max(400, Math.round(patch.glyphIntervalMs)))
  }
  if (typeof patch.glyphBreathEnabled === 'boolean') {
    next.hexGrid.glyphBreathEnabled = patch.glyphBreathEnabled
  }
  if (typeof patch.glyphBreathCycleMs === 'number') {
    next.hexGrid.glyphBreathCycleMs = Math.min(15000, Math.max(5000, Math.round(patch.glyphBreathCycleMs)))
  }
  if (typeof patch.glyphBreathScale === 'number') {
    next.hexGrid.glyphBreathScale = Math.min(1, Math.max(0, patch.glyphBreathScale))
  }
  if (typeof patch.glyphTransitionMs === 'number') {
    next.hexGrid.glyphTransitionMs = Math.min(3000, Math.max(500, Math.round(patch.glyphTransitionMs)))
  }
  if (patch.glyphFocus === 'specific' || patch.glyphFocus === 'balanced' || patch.glyphFocus === 'general') {
    next.hexGrid.glyphFocus = patch.glyphFocus
  }
  if (Array.isArray(patch.glyphPool)) {
    const known = new Set(IMAGE_GLYPH_INDEX.map((glyph) => glyph.id))
    next.hexGrid.glyphPool = patch.glyphPool.flatMap((item) => {
      if (!item || typeof item !== 'object') return []
      const record = item as { id?: unknown; role?: unknown }
      if (typeof record.id !== 'string' || !known.has(record.id)) return []
      const role = record.role === 'supporting' ? 'supporting' : 'primary'
      return [{ id: record.id, role }]
    })
  }
  if (typeof patch.glyphQuery === 'string') {
    for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
      const hits = retrieveSigils(
        input.catalog.filter((sigil) => sigil.status === 'published'),
        { intention: patch.glyphQuery, threshold: 0.2, limits: { [domain]: 2 }, domains: [domain], requireMatch: true },
      ).filter((hit) => hit.domain === domain && hit.status === 'published')
      if (hits.length === 0) continue
      next.playlists[domain] = hits.map((hit) => ({ sigilCode: hit.publicCode, amplification: next.playlists[domain][0]?.amplification ?? 4 }))
    }
  }
  if (PRIME_CELLULAR_FLOW_ENABLED && (patch.flowIntensity === 'subtle' || patch.flowIntensity === 'balanced' || patch.flowIntensity === 'active')) {
    next.fibonacciFlow = { ...next.fibonacciFlow, flowIntensity: patch.flowIntensity, enabled: true }
  }
  const published = new Set(input.catalog.filter((sigil) => sigil.status === 'published').map((sigil) => sigil.publicCode))
  if (typeof patch.sigilCode === 'string') {
    const sigil = input.catalog.find((entry) => entry.publicCode === patch.sigilCode && entry.status === 'published')
    if (!sigil || !published.has(sigil.publicCode)) {
      return { ok: false as const, reason: 'A sigil in that change is not published.', deferred }
    }
    const amplification = next.playlists[sigil.domain][0]?.amplification ?? 4
    next.playlists[sigil.domain] = [{ sigilCode: sigil.publicCode, amplification }]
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
