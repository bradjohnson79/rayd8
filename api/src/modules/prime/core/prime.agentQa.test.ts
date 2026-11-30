import { describe, expect, it } from 'vitest'
import { classifyAgentFailure, fallbackNotice } from './agentModel.js'
import { publishedPilotSigils } from './catalog.js'
import { elapsedMs } from './clock.js'
import { FIBONACCI_CYCLE_SECONDS, fibonacciSchedule, locateFibonacciPass } from './fibonacci.js'
import { createDefaultPrescription } from './prescription.js'
import { buildConversationTurn, proposeFromTools, validatePrimePrescription } from './propose.js'
import { appliedChangeNotice, interpretAdjustment, undoPlaybackNotice, validateLivePatch } from './sessionCompose.js'

const catalog = publishedPilotSigils()
const music = ['track-calm', 'track-morning']

function codes(proposal: ReturnType<typeof proposeFromTools>) {
  return proposal.proposal ? Object.values(proposal.proposal.playlists).flat().map((item) => item.sigilCode) : []
}

describe('prime agent final qa', () => {
  it('keeps physical, emotional, mental, and causal intentions on published sigils', () => {
    const physical = proposeFromTools({ intention: 'I want physical vitality and bodily ease', catalog, musicIds: music })
    const emotional = proposeFromTools({ intention: 'I want emotional peace', catalog, musicIds: music })
    const mental = proposeFromTools({ intention: 'I want mental clarity and confidence', catalog, musicIds: music })
    const causal = proposeFromTools({ intention: 'I want prosperity and stability', catalog, musicIds: music })
    for (const proposal of [physical, emotional, mental, causal]) {
      expect(proposal.applied).toBe(false)
      expect(validatePrimePrescription(proposal.proposal).success).toBe(true)
      expect(proposal.proposal?.fibonacciFlow.sequence).toBe('standard')
      expect(codes(proposal).every((code) => catalog.some((sigil) => sigil.publicCode === code))).toBe(true)
    }
    expect(physical.proposal?.playlists.physical.some((item) => item.sigilCode === 'P-VITALITY-001')).toBe(true)
    expect(emotional.proposal?.playlists.emotional.some((item) => item.sigilCode === 'E-PEACE-001')).toBe(true)
    expect(mental.proposal?.playlists.mental.length).toBeGreaterThan(0)
    expect(causal.proposal?.playlists.causal.some((item) => item.sigilCode === 'C-PROSPERITY-001')).toBe(true)
  })

  it('uses the latest intention when the conversation changes direction', () => {
    const turn = buildConversationTurn({
      messages: [
        { role: 'user', content: 'I want a calming peaceful session' },
        { role: 'user', content: 'Actually, I want physical vitality instead' },
      ],
      catalog,
      musicIds: music,
      modelUsed: false,
    })
    expect(turn.liveCall).toBe(false)
    expect(turn.notice).toMatch(/published sigils/)
    expect(turn.proposal?.intention).toMatch(/physical vitality/)
    expect(turn.proposal?.playlists.physical.some((item) => item.sigilCode === 'P-VITALITY-001')).toBe(true)
  })

  it('asks for clarification when the intention is ambiguous', () => {
    const turn = buildConversationTurn({
      messages: [{ role: 'user', content: 'Make something nice' }],
      catalog,
      musicIds: music,
    })
    expect(turn.proposal).toBeNull()
    expect(turn.followUp).toMatch(/physical ease|emotional balance/)
  })

  it('drops an unavailable sigil from a model draft', () => {
    const base = createDefaultPrescription()
    const turn = proposeFromTools({
      intention: 'A calm session',
      catalog,
      musicIds: music,
      modelUsed: true,
      draft: {
        durationMinutes: 45,
        playlists: {
          physical: [{ sigilCode: 'E-SECRET-999', amplification: 4 }],
          emotional: [{ sigilCode: 'E-PEACE-001', amplification: 3 }],
          mental: base.playlists.mental,
          causal: base.playlists.causal,
        },
      },
    })
    expect(turn.liveCall).toBe(true)
    expect(turn.proposal?.durationMinutes).toBe(45)
    expect(codes(turn)).not.toContain('E-SECRET-999')
    expect(turn.proposal?.playlists.emotional.some((item) => item.sigilCode === 'E-PEACE-001')).toBe(true)
    expect(turn.gaps.some((gap) => gap.includes('E-SECRET-999'))).toBe(true)
  })

  it('keeps a 30-minute draft duration independent of the Fibonacci cycle', () => {
    const turn = proposeFromTools({
      intention: 'A calm thirty minute session',
      catalog,
      musicIds: music,
      draft: { durationMinutes: 30 },
    })
    expect(turn.proposal?.durationMinutes).toBe(30)
    expect(turn.proposal?.fibonacciFlow.sequence).toBe('standard')
    expect(FIBONACCI_CYCLE_SECONDS).toBe(1216)
  })

  it('rejects contradictory, ambiguous, and unavailable adjustments without a partial change', () => {
    const base = createDefaultPrescription()
    const conflict = interpretAdjustment('Make the colors warmer and cooler.', base)
    expect(conflict.patch).toEqual({})
    expect(conflict.reason).toMatch(/warmer or cooler/)
    const vague = interpretAdjustment('Please change the colors.', base)
    expect(vague.patch).toEqual({})
    expect(vague.reason).toMatch(/warmer or cooler/)
    const volume = interpretAdjustment('Make the music louder and quieter.', base)
    expect(volume.patch).toEqual({})
    const visuals = interpretAdjustment('Make the colors warmer and the visuals stronger.', base)
    expect(visuals.patch).toEqual({})
    expect(visuals.reason).toMatch(/amplification/)
    const missing = interpretAdjustment('Please use E-SECRET-999.', base)
    const rejected = validateLivePatch({ base, revision: 2, expectedRevision: 2, patch: missing.patch, catalog })
    expect(rejected.ok).toBe(false)
    expect(base.playlists.emotional[0]?.sigilCode).not.toBe('E-SECRET-999')
    const duplicate = validateLivePatch({ base, revision: 2, expectedRevision: 1, patch: { spectralPalette: ['gold', 'orange', 'yellow'] }, catalog })
    expect(duplicate.ok).toBe(false)
  })

  it('prepares cooler colors, a published sigil, and status copy without applying them', () => {
    const base = createDefaultPrescription()
    const cooler = interpretAdjustment('Use cooler colors.', base)
    const checked = validateLivePatch({ base, revision: 4, expectedRevision: 4, patch: cooler.patch, catalog })
    expect(checked.ok).toBe(true)
    if (checked.ok) {
      expect(checked.next.hexGrid.spectralPalette).toEqual(['blue', 'aqua', 'violet'])
      expect(checked.next.fibonacciFlow.sequence).toBe(base.fibonacciFlow.sequence)
    }
    const peace = interpretAdjustment('Switch to E-PEACE-001.', base)
    const placed = validateLivePatch({ base, revision: 4, expectedRevision: 4, patch: peace.patch, catalog })
    expect(placed.ok).toBe(true)
    if (placed.ok) expect(placed.next.playlists.emotional.map((item) => item.sigilCode)).toEqual(['E-PEACE-001'])
    expect(base.hexGrid.spectralPalette).not.toEqual(['blue', 'aqua', 'violet'])
    expect(undoPlaybackNotice({ running: false, paused: false })).toBe('The last change was undone. Playback is still waiting.')
    expect(undoPlaybackNotice({ running: true, paused: true })).toMatch(/paused/)
    expect(undoPlaybackNotice({ running: true, paused: false })).toMatch(/clock stayed running/)
    expect(appliedChangeNotice({ running: false, paused: false })).toBe('Change applied. Playback is still waiting.')
  })

  it('classifies timeout, invalid JSON, and authentication failure without exposing a key', () => {
    expect(classifyAgentFailure({ status: 401, message: 'Incorrect API key provided: sk-secretvalue' })).toBe('authentication_rejected')
    expect(classifyAgentFailure(new Error('Request timed out.'))).toBe('timeout')
    expect(classifyAgentFailure(new SyntaxError('Unexpected token'))).toBe('invalid_json')
    expect(fallbackNotice('authentication_rejected')).toMatch(/did not compose/)
    expect(fallbackNotice('timeout')).toMatch(/timed out/)
    expect(fallbackNotice('invalid_json')).toMatch(/malformed/)
  })

  it('keeps the Fibonacci cycle at 46 passes and 1216 seconds for 30- and 45-minute clocks', () => {
    const schedule = fibonacciSchedule()
    expect(schedule).toHaveLength(46)
    expect(FIBONACCI_CYCLE_SECONDS).toBe(1216)
    expect(schedule[0]).toMatchObject({ duration: 1, direction: 'down', start: 0 })
    expect(schedule[1]).toMatchObject({ direction: 'up' })
    const reverse = schedule.find((pass) => pass.duration === 89 && pass.direction === 'down')
    expect(reverse?.start).toBeGreaterThan(0)
    const start = locateFibonacciPass(0)
    const wrapped = locateFibonacciPass(1216)
    expect(wrapped.index).toBe(start.index)
    expect(wrapped.direction).toBe(start.direction)
    for (const minutes of [30, 45]) {
      const located = locateFibonacciPass(minutes * 60)
      expect(located.start).toBeGreaterThanOrEqual(0)
      expect(located.start).toBeLessThan(1216)
      expect(located.direction === 'down' || located.direction === 'up').toBe(true)
    }
    expect(elapsedMs(5_000, 1_000, 2_000)).toBe(2_000)
    expect(elapsedMs(5_000, 1_000, 0)).toBe(4_000)
  })

  it('can leave a session on without a duration and without restarting the clock fields', () => {
    const base = createDefaultPrescription()
    expect(base.durationInfinite).toBe(false)
    const open = validateLivePatch({
      base,
      revision: 1,
      expectedRevision: 1,
      patch: interpretAdjustment('Leave the session on indefinitely.', base).patch,
      catalog,
    })
    expect(open.ok).toBe(true)
    if (!open.ok) return
    expect(open.next.durationInfinite).toBe(true)
    expect(open.next.durationMinutes).toBe(base.durationMinutes)
    expect(open.next.rotationSeconds).toBe(base.rotationSeconds)
    const limited = validateLivePatch({
      base: open.next,
      revision: 2,
      expectedRevision: 2,
      patch: interpretAdjustment('Make the session 45 minutes.', open.next).patch,
      catalog,
    })
    expect(limited.ok).toBe(true)
    if (!limited.ok) return
    expect(limited.next.durationInfinite).toBe(false)
    expect(limited.next.durationMinutes).toBe(45)
  })
})
