import { describe, expect, it } from 'vitest'
import { glyphStep } from './borderEffect.js'
import { glyphFit, hexNeighborSpacing, hexRadiusFromWidth, opaqueInkBounds } from './hex.js'
import {
  createBreathSegment,
  createGlyphStrength,
  glyphAssignment,
  glyphBreathScale,
  glyphCellWindow,
  glyphFade,
  glyphReshuffle,
  glyphTransitionWindow,
  integrateBreath,
  shownGlyphStrength,
} from './glyphMotion.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'

describe('prime glyph breathing and reshuffle', () => {
  it('keeps the breath phase when the cycle changes and eases strength', () => {
    let breath = integrateBreath(createBreathSegment(0, 8000), 2000, 8000)
    const held = breath.phase
    breath = integrateBreath(breath, 2000, 15000)
    expect(breath.phase).toBeCloseTo(held)
    expect(breath.phase).not.toBeCloseTo((2000 / 15000) * Math.PI * 2)
    breath = integrateBreath(breath, 3500, 15000)
    expect(breath.phase).toBeCloseTo(held + (1500 / 15000) * Math.PI * 2)
    const paused = integrateBreath(breath, 3500, 15000)
    expect(paused.phase).toBeCloseTo(breath.phase)

    let ease = createGlyphStrength(0, 0.05)
    const jumped = shownGlyphStrength(ease, 1000, 0.08)
    expect(jumped.shown).toBeCloseTo(0.05)
    ease = jumped.ease
    const finished = shownGlyphStrength(ease, 1000 + 450, 0.08)
    expect(finished.shown).toBeCloseTo(0.08)
    expect(glyphBreathScale(Math.PI / 2, 1)).toBeCloseTo(1.05)
    expect(glyphBreathScale(-Math.PI / 2, 1)).toBeCloseTo(0.25)
    expect(glyphBreathScale(0, 1)).toBeCloseTo(0.65)
  })

  it('keeps the largest breath inside the hex and away from the next cell', () => {
    const radius = hexRadiusFromWidth(64)
    const wide = glyphFit(400, 40, radius)
    const tall = glyphFit(40, 400, radius)
    const spacing = hexNeighborSpacing(radius)
    for (const fitted of [wide, tall]) {
      expect(fitted.width * 1.08).toBeLessThan(radius * Math.sqrt(3))
      expect(fitted.height * 1.08).toBeLessThan(radius * 2)
      expect(fitted.width * 1.08).toBeLessThan(spacing)
    }
  })

  it('staggers a different seeded arrangement and finishes inside the transition', () => {
    const first = glyphAssignment(0, 12, 20)
    const second = glyphAssignment(1, 12, 20)
    expect(second).not.toEqual(first)
    expect(new Set(glyphAssignment(3, 12, 12)).size).toBe(12)
    expect(second.every((glyph) => glyph >= 0 && glyph < 12)).toBe(true)
    const transition = glyphTransitionWindow(5000, 1500)
    expect(transition).toBe(1500)
    const fades = Array.from({ length: 24 }, (_, index) => glyphCellWindow(index, 1, transition))
    expect(new Set(fades.map((item) => item.delay.toFixed(3))).size).toBeGreaterThan(1)
    for (const item of fades) {
      expect(item.delay + item.fade).toBeLessThanOrEqual(transition + 0.001)
      expect(glyphFade(0, item.delay, item.fade)).toBe(0)
      expect(glyphFade(transition, item.delay, item.fade)).toBe(1)
    }
    const reshuffle = glyphReshuffle(15000, 15000)
    expect(reshuffle.step).toBe(1)
    expect(reshuffle.into).toBe(0)
  })

  it('leaves the shared glyph step clamp alone and keeps older sessions', () => {
    expect(glyphStep(6000, 6000)).toBe(1)
    expect(glyphStep(25000, 60000)).toBe(1)
    const current = createDefaultPrescription()
    expect(current.hexGrid.glyphIntervalMs).toBe(15000)
    expect(current.hexGrid.glyphBreathEnabled).toBe(true)
    expect(current.hexGrid.glyphBreathCycleMs).toBe(8000)
    expect(current.hexGrid.glyphBreathScale).toBe(1)
    const previousBreath = primePrescriptionSchema.parse({ ...current, hexGrid: { ...current.hexGrid, glyphBreathScale: 0.05 } })
    expect(previousBreath.hexGrid.glyphBreathScale).toBe(1)
    expect(current.fibonacciFlow.flowIntensity).toBe('balanced')
    const legacy = { ...current, hexGrid: { ...current.hexGrid } }
    delete (legacy.hexGrid as { glyphBreathEnabled?: boolean }).glyphBreathEnabled
    delete (legacy.hexGrid as { glyphBreathCycleMs?: number }).glyphBreathCycleMs
    delete (legacy.hexGrid as { glyphBreathScale?: number }).glyphBreathScale
    delete (legacy.hexGrid as { glyphTransitionMs?: number }).glyphTransitionMs
    delete (legacy.hexGrid as { glyphIntervalMs?: number }).glyphIntervalMs
    const parsed = primePrescriptionSchema.parse(legacy)
    expect(parsed.hexGrid.glyphIntervalMs).toBe(6000)
    expect(parsed.hexGrid.glyphBreathEnabled).toBe(true)
    expect(parsed.hexGrid.glyphBreathCycleMs).toBe(8000)
    expect(parsed.hexGrid.tileSize).toBe(64)
    const stored = { ...current.fibonacciFlow }
    delete (stored as { flowIntensity?: string }).flowIntensity
    const kept = primePrescriptionSchema.parse({ ...current, fibonacciFlow: stored })
    expect(kept.fibonacciFlow.flowIntensity).toBe('balanced')
    expect(kept.fibonacciFlow.sequence).toBe('standard')
  })

  it('uses opaque ink bounds so padding does not hide a five percent breath', () => {
    const width = 40
    const height = 40
    const bounds = opaqueInkBounds(width, height, (x, y) => (x >= 10 && x < 30 && y >= 12 && y < 28 ? 255 : 0))
    expect(bounds).toEqual({ x: 10, y: 12, width: 20, height: 16 })
    const radius = hexRadiusFromWidth(64)
    const fitted = glyphFit(bounds.width, bounds.height, radius)
    expect(fitted.width / fitted.height).toBeCloseTo(bounds.width / bounds.height)
    expect(fitted.width * 1.08).toBeLessThan(64)
    expect(fitted.width * 1.08).toBeLessThan(hexNeighborSpacing(radius))
  })

  it('prepares breathing changes through confirmation', () => {
    const base = createDefaultPrescription()
    const slower = interpretAdjustment('Make the glyphs breathe more slowly.', base)
    expect(slower.patch).toMatchObject({ glyphBreathCycleMs: 10000 })
    const subtle = interpretAdjustment('Make the breathing more subtle.', base)
    expect(subtle.patch).toMatchObject({ glyphBreathScale: 0.8 })
    const interval = interpretAdjustment('Change glyph positions every 30 seconds.', base)
    expect(interval.patch).toMatchObject({ glyphIntervalMs: 30000 })
    const stopped = interpretAdjustment('Stop glyph breathing.', base)
    expect(stopped.patch).toMatchObject({ glyphBreathEnabled: false })
    const restored = interpretAdjustment('Turn glyph breathing back on.', base)
    expect(restored.patch).toMatchObject({ glyphBreathEnabled: true })
    expect(interpretAdjustment('Change the glyphs.', base).patch).toEqual({})
    expect(interpretAdjustment('Stop glyph breathing and turn glyph breathing on.', base).patch).toEqual({})
    const applied = validateLivePatch({
      base,
      revision: 2,
      expectedRevision: 2,
      patch: { glyphBreathCycleMs: 12000, glyphBreathScale: 0.8, glyphIntervalMs: 30000 },
      catalog: [],
    })
    expect(applied.ok).toBe(true)
    if (applied.ok) {
      expect(applied.next.hexGrid.glyphBreathCycleMs).toBe(12000)
      expect(applied.next.hexGrid.glyphBreathScale).toBeCloseTo(0.8)
      expect(applied.next.hexGrid.glyphIntervalMs).toBe(30000)
      expect(applied.next.fibonacciFlow.sequence).toBe('standard')
    }
  })
})
