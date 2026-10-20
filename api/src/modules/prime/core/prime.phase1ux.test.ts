import { describe, expect, it } from 'vitest'
import { parseAgentContent } from './agentModel.js'
import { publishedPilotSigils } from './catalog.js'
import { borderPresentation, glyphStep } from './borderEffect.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { answersFromMessage, nextGuideTopic, prescriptionFromAnswers, randomPrescription, validateLivePatch } from './sessionCompose.js'

describe('two-step session composition', () => {
  it('parses an older saved session and keeps the fibonacci sequence', () => {
    const current = createDefaultPrescription()
    const legacy = { ...current } as Record<string, unknown>
    delete legacy.approach
    delete legacy.randomSeed
    delete legacy.assumptionFrames
    const hex = { ...(current.hexGrid as object) } as Record<string, unknown>
    delete hex.glyphIntervalMs
    delete hex.borderEffect
    legacy.hexGrid = hex
    const homunculus = { ...(current.homunculus as object) } as Record<string, unknown>
    delete homunculus.aura
    legacy.homunculus = homunculus
    const parsed = primePrescriptionSchema.parse(legacy)
    expect(parsed.approach).toBe('balanced')
    expect(parsed.hexGrid.glyphIntervalMs).toBe(6000)
    expect(parsed.homunculus.aura.enabled).toBe(true)
    expect(parsed.fibonacciFlow.sequence).toBe('standard')
    expect(parsed.hexGrid.tileSize).toBe(64)
  })

  it('builds a partial questionnaire from balanced defaults and keeps skipped fields', () => {
    const before = createDefaultPrescription()
    const built = prescriptionFromAnswers(
      { intention: 'steady vitality', physical: ['vitality'], skipped: ['emotional'] },
      publishedPilotSigils(),
    )
    expect(built.prescription.playlists.physical.some((item) => item.sigilCode === 'P-VITALITY-001')).toBe(true)
    expect(built.prescription.playlists.emotional).toEqual(before.playlists.emotional)
    expect(built.prescription.audio.cymaticGain).toBe(0.12)
    expect(built.prescription.fibonacciFlow.sequence).toBe('standard')
  })

  it('writes real approach fields', () => {
    const surface = prescriptionFromAnswers({ approach: 'surface', skipped: [] }, publishedPilotSigils()).prescription
    const deep = prescriptionFromAnswers({ approach: 'deep', skipped: [] }, publishedPilotSigils()).prescription
    expect(surface.audio.cymaticGain).toBeGreaterThan(deep.audio.cymaticGain)
    expect(surface.rotationSeconds).toBe(15)
    expect(deep.rotationSeconds).toBe(90)
    expect(surface.homunculus.aura.intensity).toBeGreaterThan(deep.homunculus.aura.intensity)
  })

  it('varies a seeded random session and keeps the seed', () => {
    const catalog = publishedPilotSigils()
    const first = randomPrescription('seed-a', catalog)
    const again = randomPrescription('seed-a', catalog)
    const second = randomPrescription('seed-b', catalog)
    expect(first.prescription.randomSeed).toBe('seed-a')
    expect(first.prescription).toEqual(again.prescription)
    expect(JSON.stringify(first.prescription)).not.toBe(JSON.stringify(second.prescription))
    for (const item of Object.values(first.prescription.playlists).flat()) {
      expect(catalog.some((sigil) => sigil.publicCode === item.sigilCode && sigil.status === 'published')).toBe(true)
    }
  })

  it('reports a missing published category without replacing that playlist', () => {
    const physicalOnly = publishedPilotSigils().filter((sigil) => sigil.domain === 'physical')
    const result = randomPrescription('gap-seed', physicalOnly)
    expect(result.gaps.some((gap) => gap.includes('emotional'))).toBe(true)
    expect(result.prescription.playlists.emotional).toEqual(createDefaultPrescription().playlists.emotional)
  })

  it('rejects a stale patch and an unpublished sigil without mutating the base', () => {
    const base = createDefaultPrescription()
    const stale = validateLivePatch({
      base,
      revision: 2,
      expectedRevision: 1,
      patch: { cymaticGain: 0.05 },
      catalog: publishedPilotSigils(),
    })
    expect(stale.ok).toBe(false)
    const unpublished = validateLivePatch({
      base,
      revision: 1,
      expectedRevision: 1,
      patch: { sigilCode: 'M-SECRET-999' },
      catalog: publishedPilotSigils(),
    })
    expect(unpublished.ok).toBe(false)
    expect(base.audio.cymaticGain).toBe(0.12)
  })

  it('accepts a color and gain patch and defers the face', () => {
    const base = createDefaultPrescription()
    const result = validateLivePatch({
      base,
      revision: 4,
      expectedRevision: 4,
      patch: { spectralPalette: ['blue', 'violet', 'aqua'], cymaticGain: 0.08, faces: true },
      catalog: publishedPilotSigils(),
    })
    expect(result.ok).toBe(true)
    if (result.ok) {
      expect(result.next.hexGrid.spectralPalette).toEqual(['blue', 'violet', 'aqua'])
      expect(result.next.audio.cymaticGain).toBe(0.08)
      expect(result.next.fibonacciFlow.sequence).toBe('standard')
      expect(result.deferred.some((item) => item.includes('faces'))).toBe(true)
    }
  })

  it('holds glyph and border motion to elapsed time', () => {
    expect(glyphStep(0, 6000)).toBe(0)
    expect(glyphStep(5999, 6000)).toBe(0)
    expect(glyphStep(6000, 6000)).toBe(1)
    expect(glyphStep(12000, 6000)).toBe(glyphStep(12000, 6000))
    const paused = borderPresentation({ elapsedMs: 1000, effect: 'gentle-pulse', pulseMs: 2400, reducedMotion: false })
    expect(borderPresentation({ elapsedMs: 1000, effect: 'gentle-pulse', pulseMs: 2400, reducedMotion: false })).toEqual(paused)
    expect(borderPresentation({ elapsedMs: 1000, effect: 'gentle-pulse', pulseMs: 2400, reducedMotion: true }).alpha).toBe(1)
  })

  it('reads a model answer record and skips questions the message already answered', () => {
    const parsed = parseAgentContent(JSON.stringify({
      answers: { intention: 'vitality and peace', durationMinutes: 30, intensity: 3, physical: 'vitality', emotional: 'peace', mental: 'clarity' },
      title: 'Vitality',
    }))
    expect(parsed?.answers?.durationMinutes).toBe(30)
    expect(parsed?.answers?.intensity).toBe(3)
    const heard = answersFromMessage("I'd like a 30-minute RAYD8 Prime Session focused on physical vitality, emotional peace, and mental clarity. Keep the effects gentle.")
    expect(heard.durationMinutes).toBe(30)
    expect(heard.intensity).toBe(3)
    expect(heard.physical).toEqual(['vitality'])
    expect(nextGuideTopic({ ...heard, skipped: [] })).toBe('approach')
  })
})
