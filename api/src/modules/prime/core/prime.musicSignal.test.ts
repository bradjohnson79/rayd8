import { describe, expect, it } from 'vitest'
import { MUSIC_GAIN_MAX, planMusicSignal } from './audio.js'
import { musicGainToPercent, percentToMusicGain, withMusicGain, withMusicTrack, withPlaybackChoice } from './playerControls.js'
import { createDefaultPrescription } from './prescription.js'

describe('music signal', () => {
  it('maps 0% through 100% onto unity gain with no extra ceiling', () => {
    expect(MUSIC_GAIN_MAX).toBe(1)
    const table = [
      [0, 0],
      [10, 0.1],
      [25, 0.25],
      [50, 0.5],
      [70, 0.7],
      [100, 1],
    ] as const
    for (const [percent, gain] of table) {
      expect(percentToMusicGain(percent)).toBe(gain)
      expect(musicGainToPercent(gain)).toBe(percent)
      const planned = planMusicSignal(gain)
      expect(planned.elementVolume).toBe(1)
      expect(planned.gainNode).toBe(gain)
      expect(planned.masterGain).toBe(1)
      expect(planned.effective).toBe(gain)
      expect(planned.elementVolume * planned.gainNode * planned.masterGain).toBe(gain)
    }
  })

  it('keeps one user-volume stage instead of stacking the same gain', () => {
    const planned = planMusicSignal(0.7)
    expect(planned.elementVolume).toBe(1)
    expect(planned.gainNode).toBe(0.7)
    expect(planned.effective).toBe(0.7)
    expect(planned.elementVolume * planned.gainNode).not.toBeCloseTo(0.49)
  })

  it('preserves the selected volume across playback modes and track changes', () => {
    const base = withMusicGain(createDefaultPrescription(), 0.7)
    for (const choice of ['visuals', 'music', 'both', 'neither'] as const) {
      expect(withPlaybackChoice(base, choice).audio.musicGain).toBe(0.7)
    }
    expect(withMusicTrack(base, base.audio.musicId).audio.musicGain).toBe(0.7)
  })

  it('does not change session timing when the volume changes', () => {
    const base = createDefaultPrescription()
    const changed = withMusicGain(withMusicGain(base, 0.25), 1)
    expect(changed.durationMinutes).toBe(base.durationMinutes)
    expect(changed.rotationSeconds).toBe(base.rotationSeconds)
    expect(changed.audio.musicGain).toBe(1)
  })
})
