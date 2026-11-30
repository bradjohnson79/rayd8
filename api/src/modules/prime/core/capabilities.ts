import { CYMATIC_GAIN_MAX, FREQUENCY_FORMULAS, MUSIC_GAIN_MAX } from './audio.js'
import { PRIME_CELLULAR_FLOW_ENABLED } from './cellularFlow.js'
import { FIBONACCI_CYCLE_SECONDS, fibonacciSchedule } from './fibonacci.js'
import { ATMOSPHERE_PALETTES, SPECTRAL_IDS } from './palette.js'
import { AURA_EFFECTS, APPROACHES, BORDER_EFFECTS } from './prescription.js'
import { PRIME_CAPABILITIES } from './propose.js'

export interface PrimeCapability {
  id: string
  group: 'sigils' | 'honeycomb' | 'homunculus' | 'fibonacci' | 'cymatics' | 'audio' | 'session'
  values: readonly string[] | { min: number; max: number }
  defaultValue: string | number | boolean
  liveAdjustable: boolean
  requiresRestart: boolean
  availability: 'supported' | 'locked' | 'unavailable'
  note: string
}

const paletteNames = Object.keys(ATMOSPHERE_PALETTES)

export function getPrimeCapabilities(): PrimeCapability[] {
  return [
    { id: 'sigil.domain', group: 'sigils', values: ['physical', 'emotional', 'mental', 'causal'], defaultValue: 'balanced', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Only published artwork can be selected.' },
    { id: 'sigil.playlist', group: 'sigils', values: ['published-codes'], defaultValue: 'published-defaults', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Up to two published sigils per domain. Unpublished codes are refused.' },
    { id: 'sigil.amplification', group: 'sigils', values: PRIME_CAPABILITIES.amplification, defaultValue: 4, liveAdjustable: false, requiresRestart: true, availability: 'supported', note: 'Set while composing. A running session keeps the applied amplification.' },
    { id: 'sigil.rotationSeconds', group: 'sigils', values: PRIME_CAPABILITIES.rotationSeconds.map(String), defaultValue: 30, liveAdjustable: false, requiresRestart: true, availability: 'supported', note: '15, 30, 60, or 90 seconds.' },
    { id: 'honeycomb.palette', group: 'honeycomb', values: [...SPECTRAL_IDS], defaultValue: paletteNames.join(','), liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Named spectral colors only. Warmer uses gold, orange, and yellow.' },
    { id: 'honeycomb.borderEffect', group: 'honeycomb', values: [...BORDER_EFFECTS], defaultValue: 'static', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Pulse, color cycle, and traveling use the session clock.' },
    { id: 'honeycomb.outlineWidth', group: 'honeycomb', values: { min: 0.5, max: 4 }, defaultValue: 1.25, liveAdjustable: false, requiresRestart: true, availability: 'supported', note: 'Set in the prescription. Not a live patch.' },
    { id: 'honeycomb.glyphIntervalMs', group: 'honeycomb', values: { min: 5000, max: 60000 }, defaultValue: 15000, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Glyph positions change on the session clock. Older saved sessions keep their stored interval. Honeycomb size and motion stay the same. The honeycomb uses the original RAYD8 image glyph library and never the assumption sigil collection.' },
    { id: 'honeycomb.glyphBreath', group: 'honeycomb', values: ['on', 'off'], defaultValue: 'on', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Glyph images breathe inside stationary cells. Reduced motion holds them still.' },
    { id: 'honeycomb.glyphBreathCycleMs', group: 'honeycomb', values: { min: 5000, max: 15000 }, defaultValue: 8000, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Breathing speed. A longer cycle is slower and does not jump the current breath.' },
    { id: 'honeycomb.glyphBreathScale', group: 'honeycomb', values: { min: 0, max: 1 }, defaultValue: 1, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Full breath shrinks each image glyph to 25% and expands it to 105% of its fitted size. A lower value eases toward the fitted size. The honeycomb geometry stays put.' },
    { id: 'honeycomb.glyphPool', group: 'honeycomb', values: ['specific', 'balanced', 'general'], defaultValue: 'general', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'The applied session repeats its selected original Image Glyphs through the honeycomb. Specific uses direct matches. Balanced is about 80 percent direct and 20 percent supporting. General wellness uses the original library. Assumption sigils stay in the four frames.' },
    { id: 'homunculus.avatar', group: 'homunculus', values: ['male', 'female'], defaultValue: 'male', liveAdjustable: false, requiresRestart: true, availability: 'supported', note: 'Figure choice is part of the applied session.' },
    { id: 'homunculus.aura', group: 'homunculus', values: [...AURA_EFFECTS, ...SPECTRAL_IDS], defaultValue: 'gentle-pulse', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Intensity can move during a session. Face placement waits for the next session.' },
    { id: 'fibonacci.sequence', group: 'fibonacci', values: ['standard'], defaultValue: 'standard', liveAdjustable: false, requiresRestart: false, availability: 'locked', note: `${fibonacciSchedule().length} passes, ${FIBONACCI_CYCLE_SECONDS} seconds. The clock cannot be reset or replaced.` },
    { id: 'fibonacci.opacity', group: 'fibonacci', values: { min: 0, max: 1 }, defaultValue: 0.5, liveAdjustable: false, requiresRestart: true, availability: PRIME_CELLULAR_FLOW_ENABLED ? 'supported' : 'unavailable', note: 'Opacity is composed with the session. The sequence stays standard. Hidden while cellular flow is disabled.' },
    { id: 'cellular.flow', group: 'fibonacci', values: ['off', 'subtle', 'balanced', 'active'], defaultValue: 'balanced', liveAdjustable: PRIME_CELLULAR_FLOW_ENABLED, requiresRestart: false, availability: PRIME_CELLULAR_FLOW_ENABLED ? 'supported' : 'unavailable', note: 'Floating colored rings. Disabled sessions keep stored intensity settings and do not render or animate them.' },
    { id: 'cymatics.formula', group: 'cymatics', values: [...FREQUENCY_FORMULAS], defaultValue: 'demo-still', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Still, rise, or warm. These are silent visual ratios, not played tones.' },
    { id: 'cymatics.geometry', group: 'cymatics', values: ['circle'], defaultValue: 'circle', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Circular resonance. Older sessions that stored square are drawn as circles.' },
    { id: 'cymatics.patternResponse', group: 'cymatics', values: { min: 0, max: 1 }, defaultValue: 0.75, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Visual intensity. 0 is the quiet formula and 1 is the fullest bounded pattern. Audio gain stays put.' },
    { id: 'cymatics.motion', group: 'cymatics', values: { min: 0, max: 1 }, defaultValue: 0.4, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Speed of the selected visualizer motion. 0 holds the pattern still. The session clock does not restart.' },
    { id: 'cymatics.tempo', group: 'cymatics', values: ['subtle', 'pulse', 'oscillate'], defaultValue: 'subtle', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Subtle drifts slowly. Pulse is fast and bright. Oscillate moves out and back. Speed sets how quickly. The session clock does not restart.' },
    { id: 'cymatics.opacity', group: 'cymatics', values: { min: 0.2, max: 0.5 }, defaultValue: 0.32, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Opacity cannot pass 0.5.' },
    { id: 'cymatics.enabled', group: 'cymatics', values: ['on', 'off'], defaultValue: 'on', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Shows or hides the silent pattern. Music playback is separate.' },
    { id: 'cymatics.gain', group: 'cymatics', values: { min: 0, max: CYMATIC_GAIN_MAX }, defaultValue: 0.12, liveAdjustable: false, requiresRestart: false, availability: 'unavailable', note: 'Stored for older sessions. Cymatic tones are not played.' },
    { id: 'audio.music', group: 'audio', values: ['approved-mux-ids'], defaultValue: 'expansion-track', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Only the three approved soundtrack ids. A missing id stays on the current track. Volume zero is mute. The clock does not restart.' },
    { id: 'audio.musicGain', group: 'audio', values: { min: 0, max: MUSIC_GAIN_MAX }, defaultValue: 0.7, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Volume can be lowered or raised inside the gain cap. Zero is mute. This is separate from sigil amplification.' },
    { id: 'audio.musicLoop', group: 'audio', values: ['on', 'off'], defaultValue: 'on', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'The selected soundtrack loops until the listener turns looping off. The session clock is unchanged.' },
    { id: 'audio.mode', group: 'audio', values: ['music', 'cymatics', 'both'], defaultValue: 'both', liveAdjustable: true, requiresRestart: false, availability: 'supported', note: 'Music starts with the session. Mute and volume are on the volume control. cymatics is the silent pattern. music plays the selected soundtrack and hides that pattern. both plays both. Turning the pattern off while cymatics is selected is neither. The figure, honeycomb, and Fibonacci field stay. The clock does not restart.' },
    { id: 'session.duration', group: 'session', values: PRIME_CAPABILITIES.durationMinutes, defaultValue: 15, liveAdjustable: true, requiresRestart: false, availability: 'supported', note: '15, 30, 45, 60, or 90 minutes, or Infinite. Infinite keeps the session running until you end it. The clock is not restarted.' },
    { id: 'session.approach', group: 'session', values: [...APPROACHES], defaultValue: 'balanced', liveAdjustable: false, requiresRestart: true, availability: 'supported', note: 'Surface, deep, balanced, or prime-decide.' },
    { id: 'session.imageGeneration', group: 'session', values: [], defaultValue: false, liveAdjustable: false, requiresRestart: false, availability: 'unavailable', note: 'The subscriber agent cannot generate or publish sigil artwork.' },
  ]
}

export function capabilityById(id: string) {
  return getPrimeCapabilities().find((entry) => entry.id === id) ?? null
}
