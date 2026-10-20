export const BORDER_EFFECTS = ['static', 'gentle-pulse', 'rhythmic-pulse', 'color-cycle', 'traveling'] as const
export type BorderEffectName = (typeof BORDER_EFFECTS)[number]

export function borderPresentation(input: {
  elapsedMs: number
  effect: BorderEffectName
  pulseMs: number
  reducedMotion: boolean
}) {
  const pulseMs = Math.min(8000, Math.max(800, input.pulseMs || 2400))
  if (input.reducedMotion || input.effect === 'static') {
    return { alpha: 1, dashOffset: 0, colorShift: 0 }
  }
  const phase = (Math.max(0, input.elapsedMs) % pulseMs) / pulseMs
  if (input.effect === 'gentle-pulse') {
    return { alpha: 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(phase * Math.PI * 2)), dashOffset: 0, colorShift: 0 }
  }
  if (input.effect === 'rhythmic-pulse') {
    return { alpha: phase < 0.18 ? 1 : 0.42, dashOffset: 0, colorShift: 0 }
  }
  if (input.effect === 'color-cycle') {
    return { alpha: 1, dashOffset: 0, colorShift: phase }
  }
  return { alpha: 1, dashOffset: phase, colorShift: 0 }
}

export function glyphStep(elapsedMs: number, intervalMs: number) {
  const interval = Math.min(20000, Math.max(400, Math.round(intervalMs) || 6000))
  if (!Number.isFinite(elapsedMs) || elapsedMs < interval) {
    return 0
  }
  return Math.floor(elapsedMs / interval)
}
