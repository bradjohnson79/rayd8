import { describe, expect, it } from 'vitest'
import { FIBONACCI_CYCLE_SECONDS, locateFibonacciPass } from './fibonacci.js'
import { cellularCurrent, cellularPosition, PRIME_CELLULAR_FLOW_ENABLED, shouldMountCellularFlow } from './cellularFlow.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'
import { publishedPilotSigils } from './catalog.js'
import { getPrimeCapabilities } from './capabilities.js'

const field = { width: 960, height: 540 }

describe('cellular flow', () => {
  it('travels the stage and stays continuous at pass seams', () => {
    const place = (index: number, elapsedMs: number, progress: number, direction: 'down' | 'up') =>
      cellularPosition({ index, elapsedMs, progress, direction, intensity: 'balanced', ...field })
    const first = place(0, 6000, 0.4, 'down')
    const later = place(0, 12000, 0.4, 'down')
    const second = place(1, 6000, 0.4, 'down')
    expect(Math.abs(later.y - first.y)).toBeGreaterThan(120)
    expect(first.direction === 'down' || first.direction === 'up').toBe(true)
    expect(second.direction).not.toBe(first.direction)
    const endOfPass = place(3, 1_216_000, 1, 'up')
    const startOfNext = place(3, 1_216_000, 0, 'down')
    expect(endOfPass.y).toBeCloseTo(startOfNext.y, 0)
    expect(cellularCurrent(0, 'down')).toBe(0)
    expect(cellularCurrent(1, 'up')).toBeCloseTo(0)
    const seam = locateFibonacciPass(FIBONACCI_CYCLE_SECONDS)
    expect(seam.progress).toBe(0)
    const before = place(4, FIBONACCI_CYCLE_SECONDS * 1000 - 1, 1, 'up')
    const after = place(4, FIBONACCI_CYCLE_SECONDS * 1000, seam.progress, seam.direction)
    expect(Math.abs(after.y - before.y)).toBeLessThan(2)
    const throughPeak = [0, 0.2, 0.5, 0.8, 1].map((progress, step) => place(0, step * 2000, progress, 'up').y)
    let forward = 0
    for (let step = 1; step < throughPeak.length; step += 1) {
      let delta = throughPeak[step]! - throughPeak[step - 1]!
      if (delta < -field.height / 2) delta += field.height + 48
      expect(delta).toBeGreaterThan(0)
      forward += delta
    }
    expect(forward).toBeGreaterThan(200)
    const exited = place(2, 0, 0, 'down')
    const returned = place(2, 12_000, 0, 'down')
    expect(returned.y).toBeGreaterThanOrEqual(-24)
    expect(returned.y).toBeLessThanOrEqual(field.height + 24)
    expect(exited.y).not.toBeCloseTo(returned.y)
  })

  it('stays suspended while the feature flag is off and still runs when the flag is on', () => {
    expect(PRIME_CELLULAR_FLOW_ENABLED).toBe(false)
    const stored = createDefaultPrescription()
    stored.fibonacciFlow.enabled = true
    stored.fibonacciFlow.flowIntensity = 'active'
    expect(shouldMountCellularFlow(stored.fibonacciFlow.enabled)).toBe(false)
    expect(shouldMountCellularFlow(true, true)).toBe(true)
    const parsed = primePrescriptionSchema.parse(stored)
    expect(parsed.fibonacciFlow.flowIntensity).toBe('active')
    expect(parsed.fibonacciFlow.sequence).toBe('standard')
    const asked = interpretAdjustment('Make the cellular flow more active.', stored)
    expect(asked.patch).toEqual({})
    const validated = validateLivePatch({
      base: stored,
      revision: 1,
      expectedRevision: 1,
      patch: asked.patch,
      catalog: publishedPilotSigils(),
    })
    expect(validated.ok).toBe(false)
    expect(stored.fibonacciFlow.flowIntensity).toBe('active')
    expect(getPrimeCapabilities().find((entry) => entry.id === 'cellular.flow')?.availability).toBe('unavailable')
    const moving = cellularPosition({ index: 0, elapsedMs: 4000, progress: 0.5, direction: 'up', intensity: 'active', width: 960, height: 540 })
    expect(moving.y).toBeGreaterThan(0)
  })
})
