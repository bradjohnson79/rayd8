import { designPlanFor, type GeometryFamily } from './geometryFamilies.js'

export const SHARED_SIGIL_STYLE =
  'Draw one Assumption Sigil as precise symbolic linework. Sacred geometry here means the discipline of clear construction, not a shared layout of concentric circles, spokes, and a central polygon. The assigned primary geometric family must dominate the silhouette. Do not enclose the symbol in concentric circles, and do not reuse one outer circular frame for every concept. Use a transparent background, clean strokes, a clear margin, and no lettering, plate, watermark, or photorealistic scene. The symbol must stay recognizable in a small hexagonal frame.'

export const TEST_SIGIL_CODES = ['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001'] as const

const BASE_AVOID = [
  'a generic concentric-circle template',
  'the same central polygon repeated with only a different ring count',
  'text, lettering, and watermarks',
  'solid backgrounds and rectangular framing plates',
  'photorealistic objects',
  'visual clutter',
  'identical symbols differentiated only by color',
]

export interface ArtDirectionSource {
  publicCode: string
  name: string
  domain: string
  category: string
  definition?: string
  description?: string
  visualBrief?: string
  stagedVisualBrief?: string | null
  primaryKeywords?: string[]
  synonyms?: string[]
}

export interface SigilArtDirection {
  publicCode: string
  name: string
  domain: string
  category: string
  symbolicMeaning: string
  visualMetaphor: string
  primaryFamily: GeometryFamily
  secondaryFamily: GeometryFamily
  silhouette: string
  movement: string
  negativeSpace: string
  primaryMotif: string
  secondaryGeometry: string
  composition: string
  avoid: string[]
  keywords: string[]
  synonyms: string[]
  priorVisualBrief: string | null
}

interface CanonDirection {
  visualMetaphor: string
  primaryMotif: string
  secondaryGeometry: string
  composition: string
  avoid?: string[]
}

const CANON: Record<string, CanonDirection> = {
  'Diaphragm Ease': {
    visualMetaphor: 'A gently expanding central arc with balanced flowing pathways, representing relaxed diaphragmatic movement.',
    primaryMotif: 'gently expanding central arc',
    secondaryGeometry: 'balanced flowing pathways',
    composition: 'Let the arc open upward between symmetrical flowing pathways. The breath is the structure. Do not stack rings around it.',
    avoid: ['stacked concentric circles', 'a medical lung diagram'],
  },
  'Emotional Radiance': {
    visualMetaphor: 'A luminous expanding radial structure with warm, outward-flowing symbolic energy.',
    primaryMotif: 'expanding radial structure',
    secondaryGeometry: 'outward-flowing arcs',
    composition: 'Send warm arcs outward from a living core. This is flowing energy, not an open sunburst and not a heart.',
    avoid: ['an open sunburst', 'a cartoon heart', 'a face'],
  },
  'Life Harmony': {
    visualMetaphor: 'Interlocking curves and balanced geometric pathways representing harmonious circumstances and interconnected aspects of life.',
    primaryMotif: 'interlocking curves',
    secondaryGeometry: 'balanced geometric pathways',
    composition: 'Join distinct curves into one balanced figure. The pathways interlock. Do not reduce harmony to repeated rings.',
    avoid: ['concentric circles', 'currency symbols'],
  },
  'Prime Heart': {
    visualMetaphor: 'An elegant geometric heart-inspired structure with balanced chambers, flowing pathways, and a harmonious central axis.',
    primaryMotif: 'geometric heart',
    secondaryGeometry: 'central axis',
    composition: 'Suggest the heart through balanced chambers and flowing pathways around a vertical axis. Do not draw a conventional cartoon heart.',
    avoid: ['a conventional cartoon heart icon', 'a medical diagram'],
  },
  'Inner Happiness': {
    visualMetaphor: 'An expanding radiant sunburst with uplifting symmetrical rays and an open central form.',
    primaryMotif: 'radiant sunburst',
    secondaryGeometry: 'open central form',
    composition: 'Open the center and lift symmetrical rays outward. Joy is expansion with an empty middle, not a warm core pouring trails of energy.',
    avoid: ['a closed radiant core', 'a smiley face'],
  },
  'Emotional Peace': {
    visualMetaphor: 'Soft flowing waveforms, harmonious curves, and balanced negative space.',
    primaryMotif: 'flowing waveforms',
    secondaryGeometry: 'harmonious curves',
    composition: 'Keep the curves slow and the negative space wide. Avoid aggressive angles and dense radial spikes.',
    avoid: ['aggressive angles', 'excessive radial complexity'],
  },
  'Mental Clarity': {
    visualMetaphor: 'A precise geometric prism with clean pathways converging toward a single point of clarity.',
    primaryMotif: 'geometric prism',
    secondaryGeometry: 'converging pathways',
    composition: 'Align the prism so every path meets one focal point. Leave clear space between the facets.',
    avoid: ['a muddy mandala', 'scattered symbols'],
  },
  'Self-Mastery': {
    visualMetaphor: 'A stable central axis enclosed by balanced geometric structures, suggesting discipline, alignment, and composure.',
    primaryMotif: 'stable central axis',
    secondaryGeometry: 'enclosing geometric structures',
    composition: 'Hold a vertical axis inside a balanced enclosure. This is inner command, not an upright column stepping forward.',
    avoid: ['a forward chevron', 'a weapon', 'a crown'],
  },
  'Mental Confidence': {
    visualMetaphor: 'A firm upright column on a clear base, with one open forward chevron.',
    primaryMotif: 'upright column',
    secondaryGeometry: 'forward chevron',
    composition: 'Stand the column on a clear base and let one chevron open forward. Do not enclose it in the mastery frame.',
    avoid: ['an enclosing cage', 'a trophy'],
  },
  Prosperity: {
    visualMetaphor: 'An elegant expanding geometric structure suggesting growth, interconnected opportunity, and abundance.',
    primaryMotif: 'expanding lattice',
    secondaryGeometry: 'interconnected pathways',
    composition: 'Let the lattice widen as its paths connect. Abundance is growth and connection, not a level foundation and not money.',
    avoid: ['currency symbols', 'coins', 'dollar signs', 'literal financial promises'],
  },
  'Financial Stability': {
    visualMetaphor: 'A wide level plinth under a simple balanced frame, suggesting circumstances that hold.',
    primaryMotif: 'level plinth',
    secondaryGeometry: 'balanced frame',
    composition: 'Keep the base wide and the frame level. Stability is a foundation, not an expanding lattice.',
    avoid: ['currency symbols', 'coins', 'dollar signs', 'an expanding growth lattice'],
  },
  'Physical Vitality': {
    visualMetaphor: 'An open stride of even geometric strokes, lively and unforced.',
    primaryMotif: 'open stride',
    secondaryGeometry: 'even paired strokes',
    composition: 'Draw movement as an open stride. Vitality is available motion, not two reservoirs and not a strain diagram.',
    avoid: ['a medical figure', 'a flexing body'],
  },
  'Energy Balance': {
    visualMetaphor: 'Two equal reservoirs joined by a level channel, holding a steady reserve.',
    primaryMotif: 'paired reservoirs',
    secondaryGeometry: 'level channel',
    composition: 'Balance two equal forms across a level channel. This is a steady reserve, not a stride and not a spike.',
    avoid: ['an explosive sunburst', 'a standing figure'],
  },
  'Warm Hands': {
    visualMetaphor: 'Five branching pathways leaving a palm-like center, carrying warmth toward the fingers.',
    primaryMotif: 'five branching pathways',
    secondaryGeometry: 'palm-like center',
    composition: 'Branch five paths from one palm-like center. Hands are a five-fold reach, not a pair of grounded fans.',
    avoid: ['feet', 'a horizontal ground fan'],
  },
  'Warm Feet': {
    visualMetaphor: 'Two grounded fans of short rays meeting a horizontal base.',
    primaryMotif: 'grounded fans',
    secondaryGeometry: 'horizontal base',
    composition: 'Set two short fans on a horizontal base. Feet meet the ground. Do not draw five finger paths.',
    avoid: ['five finger pathways', 'a palm'],
  },
  'Steady Pulse': {
    visualMetaphor: 'Equal beats joined along one fine horizontal line.',
    primaryMotif: 'equal beats on a line',
    secondaryGeometry: 'fine horizontal connector',
    composition: 'Space the beats evenly and close together on one line. This is a regular pulse, not a slowed one.',
    avoid: ['widely separated beats'],
  },
  'Pulse Calm': {
    visualMetaphor: 'Widely spaced beats resting on a long calm baseline.',
    primaryMotif: 'widely spaced beats',
    secondaryGeometry: 'calm baseline',
    composition: 'Leave generous gaps between a few beats on a long baseline. Calm is the distance between beats, not a tighter rhythm.',
    avoid: ['a tight row of equal dots'],
  },
  'Limb Warmth': {
    visualMetaphor: 'Four long branches carrying warmth from one center into the limbs.',
    primaryMotif: 'four limb branches',
    secondaryGeometry: 'shared warm center',
    composition: 'Send four long branches toward the arms and legs. This is the whole limb, not the hand and not the foot.',
    avoid: ['five finger paths', 'two foot fans'],
  },
  'Blood Warmth': {
    visualMetaphor: 'A warm inner vessel opening into branching channels.',
    primaryMotif: 'inner vessel',
    secondaryGeometry: 'branching channels',
    composition: 'Begin in one inner vessel and let channels branch from it. Do not draw a disc with a generic radial wash.',
    avoid: ['a concentric disc', 'a radial wash of identical rings'],
  },
  'Peripheral Flow': {
    visualMetaphor: 'Outward pathways that stop inside the margin at small terminal marks.',
    primaryMotif: 'outward pathways',
    secondaryGeometry: 'terminal marks inside the margin',
    composition: 'Carry the paths outward and stop them inside the transparent margin. Do not touch the canvas edge.',
    avoid: ['lines that touch the canvas edge', 'a clipped border'],
  },
  'Skin Warmth': {
    visualMetaphor: 'A thin surface contour wrapping a quiet interior, never a solid plate.',
    primaryMotif: 'thin surface contour',
    secondaryGeometry: 'quiet interior',
    composition: 'Draw one thin contour around an open interior. Warmth is on the surface, not in a core vessel.',
    avoid: ['a solid plate', 'a filled disc'],
  },
  'Deep Rest': {
    visualMetaphor: 'A descending sequence of widening quiet arcs around one still point.',
    primaryMotif: 'descending quiet arcs',
    secondaryGeometry: 'still point',
    composition: 'Widen each arc as it descends toward one still point. Rest deepens. Do not use a stack of identical concentric circles.',
    avoid: ['identical concentric circles'],
  },
}

function avoidFor(name: string, extra: string[] = []) {
  const avoid = [...BASE_AVOID, ...extra]
  if (/price|sale|trade|prosper|income|surplus|abundance/i.test(name)) {
    avoid.push('currency symbols, coins, dollar signs, and literal financial promises')
  }
  return [...new Set(avoid)]
}

export function artDirectionFor(input: ArtDirectionSource): SigilArtDirection {
  const priorVisualBrief = input.visualBrief?.trim() || input.stagedVisualBrief?.trim() || null
  const meaning = (input.definition || input.description || input.name).trim()
  const plan = designPlanFor(input)
  const canon = CANON[input.name]
  return {
    publicCode: input.publicCode,
    name: input.name,
    domain: input.domain,
    category: input.category,
    symbolicMeaning: meaning,
    visualMetaphor: plan.visualMetaphor,
    primaryFamily: plan.primaryFamily,
    secondaryFamily: plan.secondaryFamily,
    silhouette: plan.silhouette,
    movement: plan.movement,
    negativeSpace: plan.negativeSpace,
    primaryMotif: plan.silhouette,
    secondaryGeometry: plan.secondaryFamily,
    composition: plan.composition,
    avoid: avoidFor(input.name, [...plan.avoid, ...(canon?.avoid ?? [])]),
    keywords: input.primaryKeywords ?? [],
    synonyms: input.synonyms ?? [],
    priorVisualBrief,
  }
}

export function buildSigilGenerationPrompt(
  direction: SigilArtDirection,
  options?: { administratorStyle?: string; administratorNote?: string },
) {
  const extraStyle = options?.administratorStyle?.trim()
  const note = options?.administratorNote?.trim()
  return [
    `Concept: ${direction.name}.`,
    `Symbolic meaning: ${direction.symbolicMeaning}`,
    `Primary geometric family: ${direction.primaryFamily}. This family dominates the composition.`,
    `Supporting family: ${direction.secondaryFamily}. It must not replace the primary silhouette.`,
    `Unique silhouette: ${direction.silhouette}.`,
    `Composition: ${direction.composition}`,
    `Visual movement: ${direction.movement}.`,
    `Negative space: ${direction.negativeSpace}.`,
    `Visual metaphor: ${direction.visualMetaphor}`,
    SHARED_SIGIL_STYLE,
    'Technical output: one 1024 by 1024 PNG, transparent background, low-detail clean linework unless an administrator selected another supported quality. Center the symbol with a clear margin. This is raster artwork, not an SVG file.',
    `Avoid: ${direction.avoid.join('; ')}.`,
    extraStyle ? `Additional administrator style: ${extraStyle}` : '',
    note ? `Administrator note: ${note}` : '',
  ]
    .filter((part) => part.length > 0)
    .join('\n\n')
}

export function promptIsConceptSpecific(prompt: string, direction: SigilArtDirection) {
  return (
    prompt.includes(`Concept: ${direction.name}.`) &&
    prompt.includes(direction.primaryFamily) &&
    prompt.includes(direction.silhouette) &&
    prompt.includes(direction.visualMetaphor) &&
    prompt.includes('Do not enclose the symbol in concentric circles') &&
    prompt.length > SHARED_SIGIL_STYLE.length + 80
  )
}
