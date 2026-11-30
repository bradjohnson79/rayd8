import { describe, expect, it } from 'vitest'
import { createCymaticPhase, cymaticPace, cymaticPhase, cymaticTempoRate, cymaticVisualSample, formulaPattern, integrateCymaticPhase } from './audio.js'
import { FIBONACCI_CYCLE_SECONDS, fibonacciSchedule } from './fibonacci.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'
import { publishedPilotSigils } from './catalog.js'

const catalog = publishedPilotSigils()

describe('silent cymatics engine', () => {
  it('maps formulas to visual ratios and advances phase only from the session clock', () => {
    expect(formulaPattern('demo-still')).toEqual({ n: 2, m: 2 })
    expect(formulaPattern('demo-rise')).toEqual({ n: 4, m: 2 })
    expect(formulaPattern('demo-warm')).toEqual({ n: 2.4, m: 2 })
    expect(cymaticPhase(0, 1)).toBe(0)
    expect(cymaticPhase(1000, 0)).toBe(0)
    expect(cymaticPhase(1000, 1)).toBeCloseTo(6)
    expect(cymaticPhase(2000, 0.5)).toBeCloseTo(6)
    let segment = createCymaticPhase(0, 0.4, 1)
    segment = integrateCymaticPhase(segment, 1000, 0.4, 1)
    const held = segment.phase
    segment = integrateCymaticPhase(segment, 1000, 1, 1)
    expect(segment.phase).toBeCloseTo(held)
    segment = integrateCymaticPhase(segment, 2000, 1, 1)
    expect(segment.phase).toBeCloseTo(held + 6)
    const paused = integrateCymaticPhase(segment, 2000, 1, 1)
    expect(paused.phase).toBeCloseTo(segment.phase)
    const stopped = integrateCymaticPhase(integrateCymaticPhase(paused, 2000, 0, 1), 4000, 0, 1)
    expect(stopped.phase).toBeCloseTo(paused.phase)
    const stillPhase = integrateCymaticPhase(createCymaticPhase(0, 0.4, cymaticPace('demo-still')), 1000, 0.4, cymaticPace('demo-still'))
    const retuned = integrateCymaticPhase(stillPhase, 1000, 0.4, cymaticPace('demo-rise'))
    expect(retuned.phase).toBeCloseTo(stillPhase.phase)
    expect(fibonacciSchedule()).toHaveLength(46)
    expect(FIBONACCI_CYCLE_SECONDS).toBe(1216)
  })

  it('keeps an older saved session valid when movement speed is absent', () => {
    const saved = createDefaultPrescription()
    const legacy = { ...saved, cymatics: { ...saved.cymatics } }
    delete (legacy.cymatics as { motion?: number }).motion
    expect(primePrescriptionSchema.parse(legacy).cymatics.motion).toBe(0.4)
    delete (legacy.cymatics as { tempo?: string }).tempo
    expect(primePrescriptionSchema.parse(legacy).cymatics.tempo).toBe('subtle')
    expect(primePrescriptionSchema.parse(legacy).audio.audioMode).toBe('both')
  })

  it('prepares confirmed visual changes without moving audio gain or the fibonacci clock', () => {
    const base = createDefaultPrescription()
    const response = interpretAdjustment('Increase the pattern intensity.', base)
    const checked = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: response.patch, catalog })
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.next.cymatics.patternResponse).toBeCloseTo(0.95)
      expect(checked.next.cymatics.motion).toBe(base.cymatics.motion)
      expect(checked.next.audio.musicGain).toBe(base.audio.musicGain)
      expect(checked.next.audio.cymaticGain).toBe(base.audio.cymaticGain)
      expect(checked.next.fibonacciFlow.sequence).toBe('standard')
    }
    const slower = interpretAdjustment('Slow the cymatic movement.', base)
    const slowed = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: slower.patch, catalog })
    expect(slowed.ok).toBe(true)
    if (slowed.ok) {
      expect(slowed.next.cymatics.motion).toBeCloseTo(0.2)
      expect(slowed.next.audio.musicGain).toBe(base.audio.musicGain)
    }
    const opacity = interpretAdjustment('Increase the cymatic opacity.', base)
    const brighter = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: opacity.patch, catalog })
    expect(brighter.ok).toBe(true)
    if (brighter.ok) expect(brighter.next.cymatics.opacity).toBeCloseTo(0.36)
    const shape = interpretAdjustment('Use a circular cymatic pattern.', base)
    const shaped = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: shape.patch, catalog })
    expect(shaped.ok).toBe(true)
    if (shaped.ok) expect(shaped.next.cymatics.geometry).toBe('circle')
    const formula = interpretAdjustment('Switch the cymatic formula to demo-rise.', base)
    const retuned = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: formula.patch, catalog })
    expect(retuned.ok).toBe(true)
    if (retuned.ok) {
      expect(retuned.next.cymatics.formula).toBe('demo-rise')
      expect(retuned.next.audio.frequencyFormula).toBe('demo-rise')
      expect(retuned.next.fibonacciFlow.sequence).toBe('standard')
    }
    const disabled = interpretAdjustment('Turn cymatics off.', base)
    const hidden = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: disabled.patch, catalog })
    expect(hidden.ok).toBe(true)
    if (hidden.ok) expect(hidden.next.cymatics.enabled).toBe(false)
    const gain = interpretAdjustment('Increase the cymatic gain.', base)
    expect(gain.patch).toEqual({})
    expect(base.audio.cymaticGain).toBe(0.12)
  })

  it('rejects ambiguous or contradictory cymatic requests with an empty patch', () => {
    const base = createDefaultPrescription()
    expect(interpretAdjustment('Change the cymatics.', base).patch).toEqual({})
    expect(interpretAdjustment('Increase and decrease the cymatic movement.', base).patch).toEqual({})
    expect(interpretAdjustment('Use a square cymatic pattern.', base).patch).toEqual({})
    const legacySquare = primePrescriptionSchema.parse({ ...base, cymatics: { ...base.cymatics, geometry: 'square' } })
    expect(legacySquare.cymatics.geometry).toBe('square')
    expect(interpretAdjustment('Use a square cymatic pattern and a circular cymatic pattern.', base).patch).toEqual({})
    expect(interpretAdjustment('Increase and decrease the pattern intensity.', base).patch).toEqual({})
    expect(base.cymatics.patternResponse).toBe(0.75)
    expect(base.cymatics.motion).toBe(0.4)
    expect(base.cymatics.tempo).toBe('subtle')
    const pulsed = validateLivePatch({ base, revision: 4, expectedRevision: 4, patch: interpretAdjustment('Pulse the cymatic pattern.', base).patch, catalog })
    expect(pulsed.ok).toBe(true)
    if (pulsed.ok) {
      expect(pulsed.next.cymatics.tempo).toBe('pulse')
      expect(pulsed.next.audio.musicGain).toBe(base.audio.musicGain)
      expect(pulsed.next.fibonacciFlow.sequence).toBe('standard')
      expect(pulsed.next.durationMinutes).toBe(base.durationMinutes)
    }
    const swinging = validateLivePatch({ base, revision: 4, expectedRevision: 4, patch: interpretAdjustment('Oscillate the cymatics.', base).patch, catalog })
    expect(swinging.ok).toBe(true)
    if (swinging.ok) expect(swinging.next.cymatics.tempo).toBe('oscillate')
    const outward = cymaticVisualSample(Math.PI / 2, 'oscillate')
    const inward = cymaticVisualSample(Math.PI * 1.5, 'oscillate')
    expect(outward.radial).toBeGreaterThan(1)
    expect(inward.radial).toBeLessThan(-1)
    const beat = cymaticVisualSample(Math.PI / (2 * 1.35), 'pulse')
    expect(beat.envelope).toBeCloseTo(1, 5)
    expect(Math.abs(cymaticVisualSample(1, 'subtle').envelope)).toBeLessThan(0.3)
    let calm = integrateCymaticPhase(createCymaticPhase(0, 1, 1), 1000, 1, 1, 'subtle')
    let fast = integrateCymaticPhase(createCymaticPhase(0, 1, 1), 1000, 1, 1, 'pulse')
    calm = integrateCymaticPhase(calm, 2000, 1, 1, 'subtle')
    fast = integrateCymaticPhase(fast, 2000, 1, 1, 'pulse')
    expect(calm.phase).toBeCloseTo(6 + 6 * cymaticTempoRate('subtle'))
    expect(fast.phase).toBeCloseTo(6 + 6 * cymaticTempoRate('pulse'))
    expect(fast.phase).toBeGreaterThan(calm.phase)
    expect(base.audio.cymaticGain).toBe(0.12)
  })

  it('patches appearance through confirmation and leaves an upload request unchanged', () => {
    const base = createDefaultPrescription()
    const shown = interpretAdjustment('Show my face.', base)
    expect(shown.patch).toMatchObject({ showFace: true })
    const hiddenBody = interpretAdjustment('Hide my body.', base)
    expect(hiddenBody.patch).toMatchObject({ showBody: false })
    const female = interpretAdjustment('Use the female figure.', base)
    expect(female.patch).toMatchObject({ avatar: 'female' })
    const upload = interpretAdjustment('Help me upload my selfie.', base)
    expect(upload.patch).toEqual({})
    expect(upload.deferred).toContain('open-face-upload')
    expect(interpretAdjustment('Change my appearance.', base).patch).toEqual({})
    const applied = validateLivePatch({ base, revision: 1, expectedRevision: 1, patch: { showFace: true, showBody: false, avatar: 'female' }, catalog: [] })
    expect(applied.ok).toBe(true)
    if (applied.ok) {
      expect(applied.next.homunculus.showFace).toBe(true)
      expect(applied.next.homunculus.showBody).toBe(false)
      expect(applied.next.homunculus.avatar).toBe('female')
    }
    const legacy = primePrescriptionSchema.parse({ ...base, homunculus: { avatar: 'male', scale: 1, offsetX: 0, offsetY: 0 } })
    expect(legacy.homunculus.showBody).toBe(true)
    expect(legacy.homunculus.showFace).toBe(false)
  })
})
