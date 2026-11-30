export const GLYPH_INTERVAL_CHOICES = [5000, 10000, 15000, 20000, 30000, 45000, 60000] as const
export const GLYPH_STRENGTH_EASE_MS = 450

export type BreathSegment = {
  elapsedMs: number
  cycleMs: number
  phase: number
}

export type GlyphStrengthEase = {
  originMs: number
  from: number
  to: number
}

export function clampGlyphInterval(intervalMs: number) {
  const value = Number.isFinite(intervalMs) ? Math.round(intervalMs) : 15000
  return Math.min(60000, Math.max(400, value))
}

export function clampGlyphCycle(cycleMs: number) {
  const value = Number.isFinite(cycleMs) ? Math.round(cycleMs) : 8000
  return Math.min(15000, Math.max(5000, value))
}

export const GLYPH_BREATH_MIN = 0.25
export const GLYPH_BREATH_MAX = 1.05

export function clampGlyphStrength(strength: number) {
  const value = Number.isFinite(strength) ? strength : 1
  return Math.min(1, Math.max(0, value))
}

/** Older sessions stored a small plus-or-minus fraction. That breath now uses the full 25% to 105% size. */
export function migrateGlyphBreathScale(strength: number) {
  if (!Number.isFinite(strength)) return 1
  if (strength >= 0.02 && strength <= 0.08) return 1
  return clampGlyphStrength(strength)
}

export function clampGlyphTransition(transitionMs: number) {
  const value = Number.isFinite(transitionMs) ? Math.round(transitionMs) : 1500
  return Math.min(3000, Math.max(500, value))
}

export function createBreathSegment(elapsedMs = 0, cycleMs = 8000): BreathSegment {
  return {
    elapsedMs: Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0),
    cycleMs: clampGlyphCycle(cycleMs),
    phase: 0,
  }
}

/** Keep the current breath angle when the cycle length changes. */
export function integrateBreath(segment: BreathSegment, elapsedMs: number, cycleMs: number): BreathSegment {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  const cycle = clampGlyphCycle(cycleMs)
  if (elapsed + 0.5 < segment.elapsedMs) {
    return { elapsedMs: elapsed, cycleMs: cycle, phase: 0 }
  }
  const dt = Math.max(0, elapsed - segment.elapsedMs)
  const phase = segment.phase + (dt / Math.max(1, segment.cycleMs)) * Math.PI * 2
  return { elapsedMs: elapsed, cycleMs: cycle, phase }
}

export function glyphBreathScale(phase: number, strength: number) {
  const depth = clampGlyphStrength(strength)
  const shrink = 1 + (GLYPH_BREATH_MIN - 1) * depth
  const expand = 1 + (GLYPH_BREATH_MAX - 1) * depth
  const outward = (Math.sin(phase) + 1) / 2
  return shrink + (expand - shrink) * outward
}

export function createGlyphStrength(elapsedMs: number, strength: number): GlyphStrengthEase {
  const value = clampGlyphStrength(strength)
  return { originMs: Math.max(0, elapsedMs), from: value, to: value }
}

function displayedStrength(ease: GlyphStrengthEase, elapsedMs: number) {
  const t = Math.min(1, Math.max(0, (elapsedMs - ease.originMs) / GLYPH_STRENGTH_EASE_MS))
  const curved = t * t * (3 - 2 * t)
  return ease.from + (ease.to - ease.from) * curved
}

export function shownGlyphStrength(ease: GlyphStrengthEase, elapsedMs: number, target: number) {
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  const next = clampGlyphStrength(target)
  if (elapsed + 0.5 < ease.originMs) {
    return { ease: { originMs: elapsed, from: next, to: next }, shown: next }
  }
  const shown = displayedStrength(ease, elapsed)
  if (Math.abs(next - ease.to) > 0.0001) {
    return { ease: { originMs: elapsed, from: shown, to: next }, shown }
  }
  return { ease, shown }
}

export function glyphReshuffle(elapsedMs: number, intervalMs: number) {
  const interval = clampGlyphInterval(intervalMs)
  const elapsed = Math.max(0, Number.isFinite(elapsedMs) ? elapsedMs : 0)
  const step = Math.floor(elapsed / interval)
  return { step, into: elapsed - step * interval, interval }
}

export function glyphTransitionWindow(intervalMs: number, transitionMs: number) {
  const interval = clampGlyphInterval(intervalMs)
  return Math.min(clampGlyphTransition(transitionMs), interval * 0.8)
}

function mix(value: number) {
  let x = Math.imul(value ^ 0x9e3779b9, 0x85ebca6b)
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35)
  return (x ^ (x >>> 16)) >>> 0
}

function shuffled(step: number, glyphCount: number, salt: number) {
  const order = Array.from({ length: glyphCount }, (_, index) => index)
  let seed = mix(step * 997 + salt * 13 + 1)
  for (let index = order.length - 1; index > 0; index -= 1) {
    seed = mix(seed + index + 1)
    const swap = seed % (index + 1)
    const current = order[index]!
    order[index] = order[swap]!
    order[swap] = current
  }
  return order
}

function sameOrder(left: number[], right: number[]) {
  return left.length === right.length && left.every((value, index) => value === right[index])
}

function fillAssignment(step: number, glyphCount: number, cellCount: number, salt: number) {
  const result: number[] = []
  let batch = 0
  while (result.length < cellCount && batch < cellCount) {
    for (const glyph of shuffled(step, glyphCount, salt + batch)) {
      result.push(glyph)
      if (result.length === cellCount) break
    }
    batch += 1
  }
  return result
}

/** Deterministic assignment of the active glyph library. The next step does not repeat the previous order when a different one exists. */
export function glyphAssignment(step: number, glyphCount: number, cellCount: number) {
  const glyphs = Math.max(1, Math.floor(glyphCount))
  const cells = Math.max(0, Math.floor(cellCount))
  if (cells === 0) return []
  let salt = 0
  let current = fillAssignment(Math.max(0, step), glyphs, cells, salt)
  if (step > 0 && glyphs > 1) {
    const previous = fillAssignment(step - 1, glyphs, cells, 0)
    while (sameOrder(current, previous) && salt < 6) {
      salt += 1
      current = fillAssignment(step, glyphs, cells, salt)
    }
  }
  return current
}

export function glyphCellWindow(cellIndex: number, step: number, transitionMs: number) {
  const transition = Math.max(0, transitionMs)
  const span = transition * 0.42
  const fade = Math.max(0, transition - span)
  const unit = (mix(cellIndex * 131 + step * 17 + 3) % 1000) / 999
  return { delay: unit * span, fade }
}

export function glyphFade(intoMs: number, delayMs: number, fadeMs: number) {
  if (fadeMs <= 0) return intoMs >= delayMs ? 1 : 0
  return Math.min(1, Math.max(0, (intoMs - delayMs) / fadeMs))
}
