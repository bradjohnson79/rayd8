import { z } from 'zod'
import { ATMOSPHERE_PALETTES, SPECTRAL_IDS } from './palette.js'
import { outlinePx } from './amplification.js'
import {
  BASS_RESONANCE_MAX,
  CYMATIC_GAIN_MAX,
  FREQUENCY_FORMULAS,
  MUSIC_GAIN_MAX,
  OUTPUT_PROFILES,
  REVERB_MAX,
} from './audio.js'

export const spectralIdSchema = z.enum(SPECTRAL_IDS)
export const domainSchema = z.enum(['physical', 'emotional', 'mental', 'causal'])

const playlistItemSchema = z.object({
  sigilCode: z.string().min(3).max(64),
  amplification: z.number().int().min(1).max(8),
})

const playlistSchema = z.array(playlistItemSchema).min(1).max(24)

export const primePrescriptionSchema = z.object({
  durationMinutes: z.union([z.literal(15), z.literal(30), z.literal(60), z.null()]),
  rotationSeconds: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]),
  playlists: z.object({
    mental: playlistSchema,
    causal: playlistSchema,
    physical: playlistSchema,
    emotional: playlistSchema,
  }),
  hexGrid: z.object({
    enabled: z.boolean(),
    glyphSet: z.string().min(1).max(64),
    tileSize: z.number().min(36).max(140),
    gridOpacity: z.number().min(0).max(1),
    boundaryOpacity: z.number().min(0).max(1),
    boundaryGlow: z.number().min(0).max(24),
    spectralPalette: z.array(spectralIdSchema).min(1).max(12),
    colorTransitionSpeed: z.number().min(400).max(20000),
  }),
  fibonacciFlow: z
    .object({
      enabled: z.boolean(),
      opacity: z.number().min(0).max(1),
      palette: z.array(spectralIdSchema).min(1).max(12),
      particleDensity: z.number().int().min(0).max(160),
      particleSizeRange: z.tuple([z.number().min(2).max(28), z.number().min(2).max(36)]),
      sequence: z.literal('standard'),
      directionMode: z.literal('alternating-down-up'),
      transitionSettings: z.object({
        easeMs: z.number().min(0).max(1500),
      }),
    })
    .refine((value) => value.particleSizeRange[0] <= value.particleSizeRange[1], {
      message: 'Particle size range is inverted.',
    }),
  cymatics: z.object({
    enabled: z.boolean(),
    geometry: z.enum(['square', 'circle']),
    opacity: z.number().min(0.2).max(0.5),
    formula: z.enum(FREQUENCY_FORMULAS),
  }),
  audio: z.object({
    audioMode: z.enum(['music', 'cymatics', 'both']),
    outputProfile: z.enum(OUTPUT_PROFILES),
    spatialMode: z.enum(['stereo', 'hrtf']),
    spatialImmersion: z.number().min(0).max(1),
    bassResonance: z.number().min(0).max(BASS_RESONANCE_MAX),
    cymaticGain: z.number().min(0).max(CYMATIC_GAIN_MAX),
    musicGain: z.number().min(0).max(MUSIC_GAIN_MAX),
    harmonicPositioning: z.number().min(0).max(1),
    reverbAmount: z.number().min(0).max(REVERB_MAX),
    frequencyFormula: z.enum(FREQUENCY_FORMULAS),
  }),
  perimeter: z.object({
    enabled: z.boolean(),
    sampleLabel: z.string().min(1).max(120),
  }),
  border: z.object({
    enabled: z.boolean(),
    color: spectralIdSchema,
    mode: z.enum(['steady', 'dynamic']),
  }),
  aurora: z.object({
    enabled: z.boolean(),
  }),
})

export type PrimePrescription = z.infer<typeof primePrescriptionSchema>

export function createDefaultPrescription(): PrimePrescription {
  const item = (sigilCode: string, amplification = 4) => ({ sigilCode, amplification })

  return primePrescriptionSchema.parse({
    durationMinutes: 15,
    rotationSeconds: 30,
    playlists: {
      mental: [item('M-CLARITY-001', 4), item('M-CONFIDENCE-001', 5)],
      causal: [item('C-PROSPERITY-001', 3), item('C-STABILITY-001', 4)],
      physical: [item('P-VITALITY-001', 5), item('P-HEART-001', 6)],
      emotional: [item('E-PEACE-001', 3), item('E-HAPPINESS-001', 4)],
    },
    hexGrid: {
      enabled: true,
      glyphSet: 'amrita-core',
      tileSize: 72,
      gridOpacity: 0.55,
      boundaryOpacity: 0.85,
      boundaryGlow: 8,
      spectralPalette: [...ATMOSPHERE_PALETTES.balancing],
      colorTransitionSpeed: 6000,
    },
    fibonacciFlow: {
      enabled: true,
      opacity: 0.5,
      palette: [...ATMOSPHERE_PALETTES.cleansing],
      particleDensity: 48,
      particleSizeRange: [4, 14],
      sequence: 'standard',
      directionMode: 'alternating-down-up',
      transitionSettings: { easeMs: 400 },
    },
    cymatics: {
      enabled: true,
      geometry: 'square',
      opacity: 0.32,
      formula: 'demo-still',
    },
    audio: {
      audioMode: 'cymatics',
      outputProfile: 'headphones',
      spatialMode: 'hrtf',
      spatialImmersion: 0.45,
      bassResonance: 0.25,
      cymaticGain: 0.12,
      musicGain: 0.1,
      harmonicPositioning: 0.35,
      reverbAmount: 0.08,
      frequencyFormula: 'demo-still',
    },
    perimeter: {
      enabled: true,
      sampleLabel: 'Sample natal / numerology fixture',
    },
    border: {
      enabled: true,
      color: 'gold',
      mode: 'steady',
    },
    aurora: { enabled: true },
  })
}

export function amplificationMap(level: number) {
  return { level, outlinePx: outlinePx(level) }
}
