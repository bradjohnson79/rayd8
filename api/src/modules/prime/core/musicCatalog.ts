import { SHARED_AUDIO_ASSET_IDS } from '../../../config/rayd8Expansion.js'

/** Names already stored for the allowlisted Prime soundtracks. Durations are not stored. */
export const PRIME_MUSIC_TRACKS = [
  { id: SHARED_AUDIO_ASSET_IDS[0], name: 'Expansion Track' },
  { id: SHARED_AUDIO_ASSET_IDS[1], name: 'Premium Track' },
  { id: SHARED_AUDIO_ASSET_IDS[2], name: 'Monastic Soul Awakening' },
  { id: SHARED_AUDIO_ASSET_IDS[3], name: 'Theta Immersion' },
  { id: SHARED_AUDIO_ASSET_IDS[4], name: 'Himalayan Sanctuary' },
  { id: SHARED_AUDIO_ASSET_IDS[5], name: 'Infinite Radiance' },
] as const

export const DEFAULT_MUSIC_ID = PRIME_MUSIC_TRACKS[0].id

export function isApprovedMusicId(value: unknown): value is string {
  return typeof value === 'string' && PRIME_MUSIC_TRACKS.some((track) => track.id === value)
}

export function approvedMusicId(value: unknown) {
  return isApprovedMusicId(value) ? value : DEFAULT_MUSIC_ID
}

export function musicTrackByName(text: string) {
  const lower = text.toLowerCase()
  const named = (name: (typeof PRIME_MUSIC_TRACKS)[number]['name']) =>
    PRIME_MUSIC_TRACKS.find((track) => track.name === name) ?? null
  if (lower.includes('infinite radiance')) return named('Infinite Radiance')
  if (lower.includes('himalayan')) return named('Himalayan Sanctuary')
  if (lower.includes('theta')) return named('Theta Immersion')
  if (lower.includes('monastic')) return named('Monastic Soul Awakening')
  if (lower.includes('premium track') || lower.includes('premium soundtrack')) return named('Premium Track')
  if (lower.includes('expansion track') || lower.includes('expansion soundtrack')) return named('Expansion Track')
  return null
}
