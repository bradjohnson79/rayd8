import { describe, expect, it } from 'vitest'
import { classifyAgentFailure, fallbackNotice } from './agentModel.js'
import { publishedPilotSigils } from './catalog.js'
import { getPrimeCapabilities } from './capabilities.js'
import { createDefaultPrescription } from './prescription.js'
import { buildConversationTurn, explainSessionConfiguration, proposeFromTools, searchApprovedMusic, validatePrimePrescription } from './propose.js'
import { interpretAdjustment, prescriptionFromAnswers, randomPrescription, validateLivePatch } from './sessionCompose.js'

const catalog = publishedPilotSigils()
const music = ['track-calm', 'track-morning']

function proposalFor(intention: string) {
  return proposeFromTools({ intention, catalog, musicIds: music })
}

describe('prime agent director', () => {
  it('describes only controls the visualizer already has', () => {
    const registry = getPrimeCapabilities()
    expect(registry.find((entry) => entry.id === 'fibonacci.sequence')?.availability).toBe('locked')
    expect(registry.find((entry) => entry.id === 'session.imageGeneration')?.availability).toBe('unavailable')
    expect(registry.find((entry) => entry.id === 'audio.musicGain')?.liveAdjustable).toBe(true)
    expect(registry.some((entry) => entry.id === 'honeycomb.glyphSet.custom')).toBe(false)
  })

  it('builds a calming session from published emotional sigils', () => {
    const proposal = proposalFor('I want a calming, peaceful session')
    expect(proposal.applied).toBe(false)
    expect(proposal.proposal?.playlists.emotional.length).toBeGreaterThan(0)
    expect(proposal.proposal?.playlists.emotional.every((item) => item.sigilCode.startsWith('E-'))).toBe(true)
    expect(proposal.proposal?.fibonacciFlow.sequence).toBe('standard')
  })

  it('builds physical vitality, confidence with prosperity, and a mixed intention', () => {
    const vitality = proposalFor('I want physical vitality')
    expect(vitality.proposal?.playlists.physical.some((item) => item.sigilCode === 'P-VITALITY-001')).toBe(true)
    const mixed = proposalFor('Help me focus on confidence and prosperity')
    expect(mixed.proposal?.playlists.mental.length).toBeGreaterThan(0)
    expect(mixed.proposal?.playlists.causal.some((item) => item.sigilCode === 'C-PROSPERITY-001')).toBe(true)
    const both = proposalFor('A gentle session for emotional peace and mental clarity')
    expect(both.proposal?.playlists.emotional.length).toBeGreaterThan(0)
    expect(both.proposal?.playlists.mental.length).toBeGreaterThan(0)
  })

  it('asks a follow-up when the message is too small to compose', () => {
    const turn = buildConversationTurn({
      messages: [{ role: 'user', content: 'Hi' }],
      catalog,
      musicIds: music,
    })
    expect(turn.proposal).toBeNull()
    expect(turn.followUp).toMatch(/physical ease|emotional balance/)
  })

  it('keeps Surprise Me unpublished and on the standard Fibonacci sequence', () => {
    const surprise = randomPrescription('phase2-surprise', catalog)
    expect(surprise.prescription.randomSeed).toBe('phase2-surprise')
    expect(surprise.prescription.fibonacciFlow.sequence).toBe('standard')
    const again = randomPrescription('phase2-surprise', catalog)
    expect(again.prescription.playlists).toEqual(surprise.prescription.playlists)
  })

  it('lowers music volume and warms the palette without touching the clock', () => {
    const base = createDefaultPrescription()
    const volume = interpretAdjustment('Lower the music volume.', base)
    const checked = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: volume.patch, catalog })
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.next.audio.musicGain).toBeLessThan(base.audio.musicGain)
      expect(checked.next.fibonacciFlow.sequence).toBe('standard')
    }
    const warmer = interpretAdjustment('Make the colors warmer.', base)
    const visual = validateLivePatch({ base, revision: 3, expectedRevision: 3, patch: warmer.patch, catalog })
    expect(visual.ok).toBe(true)
    if (visual.ok) expect(visual.next.hexGrid.spectralPalette).toEqual(['gold', 'orange', 'yellow'])
    const aura = interpretAdjustment('Increase the aura slightly.', base)
    expect(aura.patch.auraIntensity).toBeGreaterThan(base.homunculus.aura.intensity)
  })

  it('refuses an unsupported request and an unpublished sigil', () => {
    const base = createDefaultPrescription()
    const refused = interpretAdjustment('Please generate an image and publish it.', base)
    expect(refused.reason).toMatch(/not a supported/)
    expect(Object.keys(refused.patch)).toHaveLength(0)
    const image = interpretAdjustment('Generate a new sigil image.', base)
    expect(image.reason).toMatch(/not a supported/)
    expect(image.patch).toEqual({})
    const unknown = interpretAdjustment('Please make it rain indoors.', base)
    expect(unknown.reason).toMatch(/not a supported/)
    const undo = interpretAdjustment('Undo the last change.', base)
    expect(undo.undo).toBe(true)
    const unpublished = validateLivePatch({
      base,
      revision: 1,
      expectedRevision: 1,
      patch: { sigilCode: 'E-SECRET-999' },
      catalog,
    })
    expect(unpublished.ok).toBe(false)
    expect(base.playlists.emotional[0]?.sigilCode).toBe('E-PEACE-001')
  })

  it('classifies model failures without exposing a key', () => {
    expect(classifyAgentFailure({ status: 401, message: 'Incorrect API key provided: sk-secretvalue' })).toBe('authentication_rejected')
    expect(classifyAgentFailure({ status: 403 })).toBe('permission_denied')
    expect(classifyAgentFailure({ status: 429 })).toBe('rate_limited')
    expect(classifyAgentFailure({ name: 'APIConnectionTimeoutError', message: 'Request timed out' })).toBe('timeout')
    expect(classifyAgentFailure(new Error('Request timed out.'))).toBe('timeout')
    expect(classifyAgentFailure(new SyntaxError('Unexpected token'))).toBe('invalid_json')
    expect(fallbackNotice('authentication_rejected')).toMatch(/did not compose/)
    expect(fallbackNotice('authentication_rejected')).not.toMatch(/sk-/)
    expect(fallbackNotice('timeout')).toMatch(/timed out/)
  })

  it('falls back to published sigils when the model did not answer', () => {
    const turn = buildConversationTurn({
      messages: [{ role: 'user', content: 'I want a calming peaceful session' }, { role: 'user', content: 'Create my session' }],
      catalog,
      musicIds: music,
      modelUsed: false,
    })
    expect(turn.liveCall).toBe(false)
    expect(turn.notice).toMatch(/published sigils/)
    expect(turn.proposal).not.toBeNull()
    expect(validatePrimePrescription(turn.proposal).success).toBe(true)
    expect(searchApprovedMusic(music, 'calm')).toEqual(['track-calm'])
    const explained = explainSessionConfiguration({ intention: 'calm', gaps: [], proposal: turn.proposal })
    expect(explained.sigils.length).toBeGreaterThan(12)
  })

  it('does not overwrite a manual prescription unless the caller replaces it', () => {
    const manual = prescriptionFromAnswers({
      intention: 'A quiet manual draft',
      approach: 'deep',
      physical: [],
      emotional: ['peace'],
      mental: [],
      causal: [],
      intensity: 3,
      skipped: ['physical', 'mental', 'causal', 'audio', 'duration'],
    }, catalog)
    const incoming = proposalFor('physical vitality')
    expect(manual.prescription.approach).toBe('deep')
    expect(incoming.proposal?.approach).not.toBe(manual.prescription.approach)
    expect(manual.prescription.playlists.emotional[0]?.sigilCode).toBe('E-PEACE-001')
  })
})
