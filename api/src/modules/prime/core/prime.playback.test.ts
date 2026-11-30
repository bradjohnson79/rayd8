import { describe, expect, it } from 'vitest'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'
import { PRIME_MUSIC_TRACKS, isApprovedMusicId } from './musicCatalog.js'
import { playbackChoice, withPlaybackChoice } from './playerControls.js'
import { publishedPilotSigils } from './catalog.js'
import { fibonacciSchedule } from './fibonacci.js'

const catalog = publishedPilotSigils()

describe('music selection and playback choices', () => {
  it('keeps the approved soundtrack list and defaults to the expansion track', () => {
    expect(PRIME_MUSIC_TRACKS.map((track) => track.name)).toEqual([
      'Expansion Track',
      'Premium Track',
      'Monastic Soul Awakening',
      'Theta Immersion',
      'Himalayan Sanctuary',
      'Infinite Radiance',
    ])
    const prescription = createDefaultPrescription()
    expect(prescription.audio.musicId).toBe(PRIME_MUSIC_TRACKS[0].id)
    expect(prescription.audio.musicLoop).toBe(true)
    expect(playbackChoice(prescription)).toBe('both')
    expect(isApprovedMusicId('not-a-track')).toBe(false)
    const restored = primePrescriptionSchema.parse({
      ...prescription,
      audio: { ...prescription.audio, musicId: 'not-a-track' },
    })
    expect(restored.audio.musicId).toBe(PRIME_MUSIC_TRACKS[0].id)
  })

  it('changes the soundtrack and playback mode without touching the fibonacci sequence', () => {
    const base = createDefaultPrescription()
    const sequence = fibonacciSchedule()
    const named = interpretAdjustment('Play the Monastic Soul Awakening soundtrack', base)
    expect(named.patch.musicId).toBe(PRIME_MUSIC_TRACKS[2].id)
    const applied = validateLivePatch({ base, revision: 1, expectedRevision: 1, patch: named.patch, catalog })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.next.audio.musicId).toBe(PRIME_MUSIC_TRACKS[2].id)
    expect(applied.next.fibonacciFlow.sequence).toBe('standard')
    expect(fibonacciSchedule()).toEqual(sequence)

    const unknown = validateLivePatch({
      base,
      revision: 1,
      expectedRevision: 1,
      patch: { musicId: 'missing-track' },
      catalog,
    })
    expect(unknown.ok).toBe(false)

    const visuals = withPlaybackChoice(base, 'visuals')
    const music = withPlaybackChoice(visuals, 'music')
    const both = withPlaybackChoice(music, 'both')
    const neither = withPlaybackChoice(both, 'neither')
    expect(playbackChoice(visuals)).toBe('visuals')
    expect(playbackChoice(music)).toBe('music')
    expect(music.cymatics.enabled).toBe(false)
    expect(playbackChoice(both)).toBe('both')
    expect(playbackChoice(neither)).toBe('neither')
    expect(neither.audio.audioMode).toBe('cymatics')
    expect(neither.fibonacciFlow.sequence).toBe('standard')
  })

  it('mutes music volume and can loop the selected track', () => {
    const base = createDefaultPrescription()
    const muted = interpretAdjustment('Mute the music', base)
    expect(muted.patch.musicGain).toBe(0)
    expect(muted.reason).toBeNull()
    const loop = interpretAdjustment('Loop the soundtrack', base)
    expect(loop.patch.musicLoop).toBe(true)
    const stopped = interpretAdjustment("Don't loop the soundtrack", base)
    expect(stopped.patch.musicLoop).toBe(false)
    const radiance = interpretAdjustment('Play Infinite Radiance', base)
    expect(radiance.patch.musicId).toBe(PRIME_MUSIC_TRACKS.find((track) => track.name === 'Infinite Radiance')?.id)
    const validated = validateLivePatch({ base, revision: 2, expectedRevision: 2, patch: { musicLoop: true, musicGain: 0 }, catalog })
    expect(validated.ok).toBe(true)
    if (!validated.ok) return
    expect(validated.next.audio.musicLoop).toBe(true)
    expect(validated.next.audio.musicGain).toBe(0)
    expect(validated.next.fibonacciFlow.sequence).toBe('standard')
  })
})
