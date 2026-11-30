export const CYMATIC_GAIN_MAX = 0.35
export const MUSIC_GAIN_MAX = 1
export const BASS_RESONANCE_MAX = 0.6
export const REVERB_MAX = 0.35
export const BASS_FREQUENCY_FLOOR_HZ = 40

export const OUTPUT_PROFILES = [
  'mobile-builtin',
  'headphones',
  'stereo-speakers',
  'tv-soundbar',
  'surround-subwoofer',
] as const

export type OutputProfile = (typeof OUTPUT_PROFILES)[number]

export const FREQUENCY_FORMULAS = ['demo-still', 'demo-rise', 'demo-warm'] as const
export type FrequencyFormula = (typeof FREQUENCY_FORMULAS)[number]

export function clampUnit(value: number, max: number) {
  if (!Number.isFinite(value)) {
    return 0
  }

  return Math.min(max, Math.max(0, value))
}

/** One user-volume stage. The media element and any master stay at unity once the graph is connected. */
export function planMusicSignal(userGain: number) {
  const selected = clampUnit(userGain, MUSIC_GAIN_MAX)
  return {
    elementVolume: 1,
    gainNode: selected,
    masterGain: 1 as const,
    effective: selected,
  }
}

export function resolveSpatialMode(profile: OutputProfile, requested: 'stereo' | 'hrtf', hrtfAvailable: boolean) {
  if (profile === 'headphones' && requested === 'hrtf' && hrtfAvailable) {
    return 'hrtf' as const
  }

  return 'stereo' as const
}

export function bassShelfDb(profile: OutputProfile) {
  switch (profile) {
    case 'mobile-builtin':
      return -4
    case 'stereo-speakers':
      return -2
    case 'tv-soundbar':
      return -1
    case 'surround-subwoofer':
      return 3
    case 'headphones':
      return 0
    default:
      return 0
  }
}

export function formulaFrequencies(formula: FrequencyFormula) {
  switch (formula) {
    case 'demo-rise':
      return { fundamental: 192, bass: 48, harmonics: [384] }
    case 'demo-warm':
      return { fundamental: 96, bass: 40, harmonics: [192] }
    case 'demo-still':
    default:
      return { fundamental: 128, bass: 64, harmonics: [256] }
  }
}

/** Spatial nodal ratios for the silent visual. These values are not played. */
export function formulaPattern(formula: FrequencyFormula) {
  const tones = formulaFrequencies(formula)
  const harmonic = tones.harmonics[0] ?? tones.fundamental * 2
  return {
    n: tones.fundamental / tones.bass,
    m: harmonic / tones.fundamental,
  }
}

/** Radians per second at movement speed 1. The shader turns this into traveling waves. */
export const CYMATIC_PHASE_RATE = 6

export const CYMATIC_TEMPOS = ['subtle', 'pulse', 'oscillate'] as const
export type CymaticTempo = (typeof CYMATIC_TEMPOS)[number]

/** Subtle stays slow. Pulse runs faster. Oscillate keeps a middle rate and reverses direction in the sample. */
export function cymaticTempoRate(tempo: CymaticTempo) {
  if (tempo === 'pulse') return 1.8
  if (tempo === 'oscillate') return 1.05
  return 0.55
}

export type CymaticPhaseSegment = {
  elapsedMs: number
  rate: number
  phase: number
}

export function cymaticPace(formula: FrequencyFormula) {
  if (formula === 'demo-still') return 0.62
  if (formula === 'demo-warm') return 0.84
  return 1
}

function clampSpeed(motion: number) {
  return Math.min(1, Math.max(0, Number.isFinite(motion) ? motion : 0))
}

function clampPace(pace: number) {
  return Math.min(1, Math.max(0, Number.isFinite(pace) ? pace : 1))
}

export function createCymaticPhase(elapsedMs = 0, motion = 0, pace = 1): CymaticPhaseSegment {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  return { elapsedMs: elapsed, rate: clampSpeed(motion) * clampPace(pace) * CYMATIC_PHASE_RATE, phase: 0 }
}

/** Advance phase from the session clock. The rate applies to the interval that just passed, so a new speed does not jump. */
export function integrateCymaticPhase(
  segment: CymaticPhaseSegment,
  elapsedMs: number,
  motion: number,
  pace = 1,
  tempo?: CymaticTempo,
): CymaticPhaseSegment {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  const rate = clampSpeed(motion) * clampPace(pace) * (tempo ? cymaticTempoRate(tempo) : 1) * CYMATIC_PHASE_RATE
  if (elapsed + 0.5 < segment.elapsedMs) {
    return { elapsedMs: elapsed, rate, phase: 0 }
  }
  const dt = Math.max(0, elapsed - segment.elapsedMs) / 1000
  return { elapsedMs: elapsed, rate, phase: segment.phase + dt * segment.rate }
}

export function cymaticPhase(elapsedMs: number, motion: number) {
  const speed = clampSpeed(motion)
  return integrateCymaticPhase(createCymaticPhase(0, speed, 1), elapsedMs, speed, 1).phase
}

export function cymaticVisualSample(phase: number, tempo: CymaticTempo = 'subtle') {
  const tau = Math.PI * 2
  const wrap = (value: number) => ((value % tau) + tau) % tau
  if (tempo === 'oscillate') {
    const swing = Math.sin(phase)
    return {
      travel: swing * Math.PI,
      cross: swing * 2.4,
      angle: swing * 1.6,
      radial: swing * 2.2,
      envelope: swing,
      evolve: 0.5 + 0.5 * swing,
    }
  }
  if (tempo === 'pulse') {
    const beat = Math.sin(phase * 1.35)
    return {
      travel: wrap(phase * 1.15),
      cross: wrap(phase * 0.82),
      angle: wrap(phase * 0.64),
      radial: wrap(phase * 0.48),
      envelope: beat,
      evolve: 0.5 + 0.5 * Math.max(0, beat),
    }
  }
  return {
    travel: wrap(phase * 0.42),
    cross: wrap(phase * 0.26),
    angle: wrap(phase * 0.18),
    radial: wrap(phase * 0.14),
    envelope: Math.sin(phase * 0.1) * 0.28,
    evolve: 0.5 + 0.5 * Math.sin(phase * 0.06),
  }
}
