import { MUSIC_GAIN_MAX } from './audio.js'
import type { PrimePrescription } from './prescription.js'
import { playlistIndex } from './rotation.js'

export const TOOLBAR_PANELS = {
  volume: 'volume',
  amplify: 'amplify',
  rotation: 'rotation',
  filters: 'filters',
  duration: 'duration',
  playback: 'playback',
  photo: 'photo',
} as const

export type ToolbarPanel = (typeof TOOLBAR_PANELS)[keyof typeof TOOLBAR_PANELS]

export const FRAME_CHANNELS = ['physical', 'emotional', 'mental', 'causal'] as const
export type FrameChannel = (typeof FRAME_CHANNELS)[number]

export function musicGainToPercent(gain: number) {
  if (!Number.isFinite(gain) || gain <= 0) return 0
  return Math.round((Math.min(MUSIC_GAIN_MAX, gain) / MUSIC_GAIN_MAX) * 100)
}

export function percentToMusicGain(percent: number) {
  const clamped = Math.min(100, Math.max(0, Number.isFinite(percent) ? percent : 0))
  return Math.round((clamped / 100) * MUSIC_GAIN_MAX * 1000) / 1000
}

export function withMusicGain(prescription: PrimePrescription, gain: number): PrimePrescription {
  const musicGain = Math.min(MUSIC_GAIN_MAX, Math.max(0, Number.isFinite(gain) ? gain : 0))
  return { ...prescription, audio: { ...prescription.audio, musicGain } }
}

export type PlaybackChoice = 'visuals' | 'music' | 'both' | 'neither'

/** Visuals means the silent cymatic pattern. Music does not hide the figure, honeycomb, or Fibonacci field. */
export function playbackChoice(prescription: PrimePrescription): PlaybackChoice {
  const music = prescription.audio.audioMode !== 'cymatics'
  const visuals = prescription.cymatics.enabled
  if (music && visuals) return 'both'
  if (music) return 'music'
  if (visuals) return 'visuals'
  return 'neither'
}

export function withPlaybackChoice(prescription: PrimePrescription, choice: PlaybackChoice): PrimePrescription {
  if (choice === 'music') {
    return {
      ...prescription,
      audio: { ...prescription.audio, audioMode: 'music' },
      cymatics: { ...prescription.cymatics, enabled: false },
    }
  }
  if (choice === 'both') {
    return {
      ...prescription,
      audio: { ...prescription.audio, audioMode: 'both' },
      cymatics: { ...prescription.cymatics, enabled: true },
    }
  }
  if (choice === 'neither') {
    return {
      ...prescription,
      audio: { ...prescription.audio, audioMode: 'cymatics' },
      cymatics: { ...prescription.cymatics, enabled: false },
    }
  }
  return {
    ...prescription,
    audio: { ...prescription.audio, audioMode: 'cymatics' },
    cymatics: { ...prescription.cymatics, enabled: true },
  }
}

export function withMusicTrack(prescription: PrimePrescription, musicId: string, musicLoop = prescription.audio.musicLoop): PrimePrescription {
  return { ...prescription, audio: { ...prescription.audio, musicId, musicLoop } }
}

export function shownPlaylistItem(prescription: PrimePrescription, channel: FrameChannel, elapsedMs: number) {
  const playlist = prescription.playlists[channel]
  const index = playlistIndex(elapsedMs, prescription.rotationSeconds, playlist.length)
  const item = playlist[index]
  return {
    index,
    sigilCode: item?.sigilCode ?? '',
    amplification: item?.amplification ?? 4,
  }
}

export function withShownAmplification(
  prescription: PrimePrescription,
  channel: FrameChannel,
  elapsedMs: number,
  level: number,
): PrimePrescription {
  const playlist = prescription.playlists[channel]
  const index = playlistIndex(elapsedMs, prescription.rotationSeconds, playlist.length)
  const amplification = Math.min(8, Math.max(1, Math.round(level)))
  return {
    ...prescription,
    playlists: {
      ...prescription.playlists,
      [channel]: playlist.map((item, itemIndex) => (itemIndex === index ? { ...item, amplification } : item)),
    },
  }
}
