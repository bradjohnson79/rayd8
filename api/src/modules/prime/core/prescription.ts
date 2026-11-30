import { z } from 'zod'
import { ATMOSPHERE_PALETTES, SPECTRAL_IDS } from './palette.js'
import { outlinePx } from './amplification.js'
import {
  BASS_RESONANCE_MAX,
  CYMATIC_GAIN_MAX,
  CYMATIC_TEMPOS,
  FREQUENCY_FORMULAS,
  MUSIC_GAIN_MAX,
  OUTPUT_PROFILES,
  REVERB_MAX,
} from './audio.js'
import { GLYPH_FOCI } from './imageGlyphIndex.js'
import { migrateGlyphBreathScale } from './glyphMotion.js'
import { approvedMusicId } from './musicCatalog.js'

export const spectralIdSchema = z.enum(SPECTRAL_IDS)
export const domainSchema = z.enum(['physical', 'emotional', 'mental', 'causal'])

const playlistItemSchema = z.object({
  sigilCode: z.string().min(3).max(64),
  amplification: z.number().int().min(1).max(8),
})

const playlistSchema = z.array(playlistItemSchema).max(24)

export const HOMUNCULUS_ASPECT = 9 / 16

/** Share of the crop viewport occupied by the face oval. Preview and export both use this. */
export const FACE_OVAL = { width: 0.62, height: 0.78 } as const

export type FacePlacement = {
  centerX: number
  centerY: number
  width: number
  height: number
}

export function faceFrameHeight(size: number) {
  return size * (FACE_OVAL.height / FACE_OVAL.width) * HOMUNCULUS_ASPECT
}

function roundTenth(value: number) {
  return Math.round(value * 10) / 10
}

function facePlacement(centerX: number, centerY: number, width: number): FacePlacement {
  return { centerX, centerY, width, height: faceFrameHeight(width) }
}

/**
 * Destination of the cropped face on each body illustration, as percentages of
 * that illustration. Height follows the exported oval, so the photograph is not
 * stretched. Measured on the native 720×1280 assets and enlarged about 11–13%
 * past the cheeks: male face about x 42.5–57.4 and y 5.3–14.2; female face
 * about x 42.0–57.1 and y 5.3–14.2.
 */
export const FACE_PLACEMENT = {
  male: facePlacement(50, 9.42, 17),
  female: facePlacement(49.6, 9.29, 17.2),
} as const

function frameFromPlacement(placement: FacePlacement) {
  return {
    left: roundTenth(placement.centerX - placement.width / 2),
    top: roundTenth(placement.centerY - placement.height / 2),
    size: placement.width,
  }
}

export const DEFAULT_FACE_FRAMES = {
  male: frameFromPlacement(FACE_PLACEMENT.male),
  female: frameFromPlacement(FACE_PLACEMENT.female),
} as const

const faceFrameSchema = z.object({
  left: z.number().min(0).max(80),
  top: z.number().min(0).max(80),
  size: z.number().min(6).max(40),
})

const facePlacementSchema = z.object({
  scale: z.number().min(0.6).max(1.8),
  offsetX: z.number().min(-40).max(40),
  offsetY: z.number().min(-40).max(40),
  frame: faceFrameSchema.optional(),
})

const defaultFacePlacement = { scale: 1, offsetX: 0, offsetY: 0 }

export const APPROACHES = ['surface', 'deep', 'balanced', 'prime-decide'] as const
export const BORDER_EFFECTS = ['static', 'gentle-pulse', 'rhythmic-pulse', 'color-cycle', 'traveling'] as const
export const AURA_EFFECTS = ['static', 'gentle-pulse', 'rhythmic-pulse', 'color-cycle'] as const

const borderEffectSchema = z.object({
  effect: z.enum(BORDER_EFFECTS).default('static'),
  color: spectralIdSchema.default('aqua'),
  thickness: z.number().min(0.5).max(4).default(1.25),
  intensity: z.number().min(0).max(1).default(0.45),
  pulseMs: z.number().int().min(800).max(8000).default(2400),
})

const auraSchema = z.object({
  enabled: z.boolean().default(true),
  effect: z.enum(AURA_EFFECTS).default('gentle-pulse'),
  color: spectralIdSchema.default('violet'),
  intensity: z.number().min(0).max(1).default(0.45),
  thickness: z.number().min(1).max(18).default(8),
})

export const primePrescriptionSchema = z.object({
  sessionName: z.string().trim().min(1).max(80).default('Prime session'),
  intention: z.string().trim().max(280).default(''),
  approach: z.enum(APPROACHES).default('balanced'),
  randomSeed: z.string().max(40).nullable().default(null),
  durationMinutes: z.number().int().min(5).max(120),
  durationInfinite: z.boolean().default(false),
  rotationSeconds: z.union([z.literal(15), z.literal(30), z.literal(60), z.literal(90)]),
  homunculus: z
    .object({
      avatar: z.enum(['male', 'female']),
      scale: z.number().min(0.6).max(1.8),
      offsetX: z.number().min(-40).max(40),
      offsetY: z.number().min(-40).max(40),
      faces: z
        .object({
          male: facePlacementSchema,
          female: facePlacementSchema,
        })
        .optional(),
      aura: auraSchema.optional(),
      showBody: z.boolean().default(true),
      showFace: z.boolean().default(false),
    })
    .default({ avatar: 'male', ...defaultFacePlacement, showBody: true, showFace: false })
    .transform((value) => {
      const placed = (avatar: 'male' | 'female') => {
        const face = value.faces?.[avatar]
        return {
          scale: face?.scale ?? value.scale,
          offsetX: face?.offsetX ?? value.offsetX,
          offsetY: face?.offsetY ?? value.offsetY,
          frame: face?.frame ?? { ...DEFAULT_FACE_FRAMES[avatar] },
        }
      }
      const faces = { male: placed('male'), female: placed('female') }
      const active = faces[value.avatar]
      return {
        avatar: value.avatar,
        scale: active.scale,
        offsetX: active.offsetX,
        offsetY: active.offsetY,
        faces,
        aura: auraSchema.parse(value.aura ?? {}),
        showBody: value.showBody,
        showFace: value.showFace,
      }
    }),
  playlists: z.object({
    mental: playlistSchema,
    causal: playlistSchema,
    physical: playlistSchema,
    emotional: playlistSchema,
  }),
  hexGrid: z.object({
    enabled: z.boolean(),
    glyphSet: z.string().min(1).max(64),
    glyphFocus: z.enum(GLYPH_FOCI).default('general'),
    glyphPool: z.array(z.object({ id: z.string().min(1).max(80), role: z.enum(['primary', 'supporting']) })).max(80).default([]),
    glyphRecommendation: z.array(z.object({ id: z.string().min(1).max(80), role: z.enum(['primary', 'supporting']) })).max(80).default([]),
    glyphRecommendationFocus: z.enum(GLYPH_FOCI).default('general'),
    tileSize: z.number().min(40).max(220),
    gridOpacity: z.number().min(0).max(1),
    boundaryOpacity: z.number().min(0).max(1),
    boundaryGlow: z.number().min(0).max(12).default(3),
    outlineWidth: z.number().min(0.5).max(4).default(1.25),
    glyphOpacity: z.number().min(0).max(1).default(0.92),
    spectralPalette: z.array(spectralIdSchema).min(1).max(12),
    colorTransitionSpeed: z.number().min(400).max(20000),
    glyphIntervalMs: z.number().int().min(400).max(60000).default(6000),
    glyphBreathEnabled: z.boolean().default(true),
    glyphBreathCycleMs: z.number().int().min(5000).max(15000).default(8000),
    glyphBreathScale: z.number().min(0).max(1).default(1).transform(migrateGlyphBreathScale),
    glyphTransitionMs: z.number().int().min(500).max(3000).default(1500),
    borderEffect: borderEffectSchema.default({
      effect: 'static',
      color: 'aqua',
      thickness: 1.25,
      intensity: 0.45,
      pulseMs: 2400,
    }),
  }),
  assumptionFrames: borderEffectSchema.default({
    effect: 'gentle-pulse',
    color: 'gold',
    thickness: 1.5,
    intensity: 0.55,
    pulseMs: 2800,
  }),
  fibonacciFlow: z
    .object({
      enabled: z.boolean(),
      opacity: z.number().min(0).max(1),
      palette: z.array(spectralIdSchema).min(1).max(12),
      particleDensity: z.number().int().min(0).max(160),
      particleSizeRange: z.tuple([z.number().min(2).max(28), z.number().min(2).max(36)]),
      sequence: z.literal('standard'),
      flowIntensity: z.enum(['subtle', 'balanced', 'active']).default('balanced'),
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
    patternResponse: z.number().min(0).max(1).default(0.75),
    motion: z.number().min(0).max(1).default(0.4),
    tempo: z.enum(CYMATIC_TEMPOS).default('subtle'),
  }),
  audio: z.object({
    audioMode: z.enum(['music', 'cymatics', 'both']),
    outputProfile: z.enum(OUTPUT_PROFILES),
    spatialMode: z.enum(['stereo', 'hrtf']),
    spatialImmersion: z.number().min(0).max(1),
    bassResonance: z.number().min(0).max(BASS_RESONANCE_MAX),
    cymaticGain: z.number().min(0).max(CYMATIC_GAIN_MAX),
    musicGain: z.number().min(0).max(MUSIC_GAIN_MAX),
    musicId: z
      .string()
      .max(120)
      .optional()
      .transform((value) => approvedMusicId(value)),
    musicLoop: z.boolean().default(true),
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
    sessionName: 'Prime session',
    intention: '',
    durationMinutes: 15,
    rotationSeconds: 30,
    homunculus: {
      avatar: 'male',
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      faces: {
        male: { scale: 1, offsetX: 0, offsetY: 0, frame: { ...DEFAULT_FACE_FRAMES.male } },
        female: { scale: 1, offsetX: 0, offsetY: 0, frame: { ...DEFAULT_FACE_FRAMES.female } },
      },
      showBody: true,
      showFace: false,
    },
    playlists: {
      mental: [item('M-CLARITY-001', 4), item('M-MASTERY-001', 5)],
      causal: [item('C-PROSPERITY-001', 3), item('C-STABILITY-001', 4)],
      physical: [item('P-VITALITY-001', 5), item('P-HEART-001', 6)],
      emotional: [item('E-PEACE-001', 3), item('E-HAPPINESS-001', 4)],
    },
    hexGrid: {
      enabled: true,
      glyphSet: 'amrita-core',
      tileSize: 64,
      gridOpacity: 0.92,
      boundaryOpacity: 0.8,
      boundaryGlow: 2,
      outlineWidth: 1.25,
      glyphOpacity: 0.92,
      spectralPalette: [...ATMOSPHERE_PALETTES.balancing],
      colorTransitionSpeed: 6000,
      glyphIntervalMs: 15000,
    },
    fibonacciFlow: {
      enabled: true,
      opacity: 0.5,
      palette: [...ATMOSPHERE_PALETTES.cleansing],
      particleDensity: 48,
      particleSizeRange: [4, 14],
      sequence: 'standard',
      flowIntensity: 'balanced',
      directionMode: 'alternating-down-up',
      transitionSettings: { easeMs: 400 },
    },
    cymatics: {
      enabled: true,
      geometry: 'circle',
      opacity: 0.32,
      formula: 'demo-still',
      patternResponse: 0.75,
      motion: 0.4,
      tempo: 'subtle',
    },
    audio: {
      audioMode: 'both',
      outputProfile: 'headphones',
      spatialMode: 'hrtf',
      spatialImmersion: 0.45,
      bassResonance: 0.25,
      cymaticGain: 0.12,
      musicGain: 0.7,
      harmonicPositioning: 0.35,
      reverbAmount: 0.08,
      frequencyFormula: 'demo-still',
    },
    perimeter: {
      enabled: false,
      sampleLabel: 'Sample natal / numerology fixture',
    },
    border: {
      enabled: false,
      color: 'gold',
      mode: 'steady',
    },
    aurora: { enabled: true },
  })
}

export function amplificationMap(level: number) {
  return { level, outlinePx: outlinePx(level) }
}
