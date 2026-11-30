import { describe, expect, it } from 'vitest'
import { MUSIC_GAIN_MAX } from './audio.js'
import {
  FRAME_CHANNELS,
  TOOLBAR_PANELS,
  musicGainToPercent,
  percentToMusicGain,
  shownPlaylistItem,
  withMusicGain,
  withShownAmplification,
} from './playerControls.js'
import { createDefaultPrescription } from './prescription.js'

describe('player controls', () => {
  it('keeps volume and amplification on different panels', () => {
    expect(TOOLBAR_PANELS.volume).toBe('volume')
    expect(TOOLBAR_PANELS.amplify).toBe('amplify')
    expect(TOOLBAR_PANELS.volume).not.toBe(TOOLBAR_PANELS.amplify)
  })

  it('maps the slider to the permitted gain without exposing the cap', () => {
    const base = createDefaultPrescription()
    expect(percentToMusicGain(100)).toBe(MUSIC_GAIN_MAX)
    expect(percentToMusicGain(0)).toBe(0)
    expect(musicGainToPercent(MUSIC_GAIN_MAX)).toBe(100)
    const half = withMusicGain(base, percentToMusicGain(50))
    expect(half.audio.musicGain).toBeCloseTo(MUSIC_GAIN_MAX / 2, 3)
    expect(half.playlists.physical[0]?.amplification).toBe(base.playlists.physical[0]?.amplification)
    expect(half.playlists.emotional[1]?.amplification).toBe(base.playlists.emotional[1]?.amplification)
    const percent = musicGainToPercent(base.audio.musicGain)
    const restored = withMusicGain(half, percentToMusicGain(percent))
    expect(musicGainToPercent(restored.audio.musicGain)).toBe(percent)
    expect(restored.audio.musicGain).toBeLessThanOrEqual(MUSIC_GAIN_MAX)
  })

  it('follows the sigil on screen and leaves the others alone', () => {
    const base = createDefaultPrescription()
    const first = shownPlaylistItem(base, 'physical', 0)
    expect(first.sigilCode).toBe('P-VITALITY-001')
    expect(first.amplification).toBe(5)
    const changed = withShownAmplification(base, 'physical', 0, 2)
    expect(changed.playlists.physical[0]?.amplification).toBe(2)
    expect(changed.playlists.physical[1]?.amplification).toBe(6)
    expect(changed.playlists.mental[0]?.amplification).toBe(base.playlists.mental[0]?.amplification)
    expect(changed.audio.musicGain).toBe(base.audio.musicGain)
    const rotated = shownPlaylistItem(changed, 'physical', base.rotationSeconds * 1000)
    expect(rotated.sigilCode).toBe('P-HEART-001')
    expect(rotated.amplification).toBe(6)
    expect(shownPlaylistItem(changed, 'physical', 0).amplification).toBe(2)
    for (const channel of FRAME_CHANNELS) {
      if (channel === 'physical') continue
      expect(shownPlaylistItem(changed, channel, 0).amplification).toBe(shownPlaylistItem(base, channel, 0).amplification)
    }
  })
})
