import { outlinePx } from './amplification.js'
import { contourUnits, renderContouredSigil } from './svg.js'
import {
  STROKE_MAX,
  STROKE_MIN,
  V2_FAMILIES,
  occupancy,
  renderV2Svg,
  selectPilot,
  type V2Family,
  type V2Identity,
  type V2Stroke,
} from './foundryV2.js'

export { selectPilot, V2_FAMILIES, STROKE_MIN, STROKE_MAX }
export type { V2Family, V2Identity, V2Stroke }

export const V3_MAX_ATTEMPTS = 8
const V3_STROKE_MIN = 7.5
const V3_STROKE_MAX = 18
const PRIMARY = 15.6
const SECONDARY = 9.45

export const REVIEW_STATUSES = ['needs_review', 'accepted_for_review', 'rejected', 'revision_required'] as const
export type ReviewStatus = (typeof REVIEW_STATUSES)[number]

type Point = [number, number]
type Symmetry = 'radial' | 'axial' | 'asymmetric' | 'distributed'

export interface MotifDefinition {
  id: string
  constructionId: string
  family: V2Family
  tags: string[]
  silhouette: string
  composition: string
  symmetry: Symmetry
  negativeSpace: string
  distinguishing: string
  rationale: string
  build: () => V2Stroke[]
}

export interface SemanticPlan {
  primaryConcept: string
  secondaryConcept: string
  interpretation: string
  motifId: string
  constructionId: string
  supportingMotifs: string[]
  family: V2Family
  composition: string
  symmetry: Symmetry
  lineHierarchy: string
  silhouette: string
  complexity: 'deliberate-minimal' | 'moderate'
  negativeSpace: string
  distinguishing: string
  rationale: string
  semanticConnected: boolean
}

export interface QualityGates {
  semantic: 'connected' | 'semantic_review_required'
  uniqueness: 'distinct' | 'strong_duplicate'
  readability: 'readable' | 'review'
  technical: 'valid' | 'invalid'
}

export interface V3Similarity {
  strong: boolean
  exact: boolean
  shape: number
  absolute: number
  topology: number
  negativeSpace: number
  at64: number
  at128: number
  reason: string
  conflictCode: string
}

export interface V3Design {
  code: string
  plan: SemanticPlan
  strokes: V2Stroke[]
  svg: string
  attempt: number
}

export interface FrameCheck {
  amplification: 4
  outlinePx: number
  referenceFramePx: 140
  artworkPx: number
  merged: boolean
  clipped: boolean
  contrast: string
}

export interface V3Candidate {
  code: string
  name: string
  domain: string
  category: string
  family: V2Family
  motifId: string
  constructionId: string
  attempt: number
  svg: string
  plan: SemanticPlan
  gates: QualityGates
  conflict: string | null
  similarityReason: string | null
  frame: FrameCheck
  reviewStatus: ReviewStatus
}

const ANCHORS: Record<string, string> = {
  'ear ease': 'auditory-spiral',
  visioning: 'opening-horizon',
  'plan calm': 'ordered-paths',
  'steady income': 'supported-intervals',
  'knee ease': 'hinge',
  'grief ease': 'descending-release',
  'memory quiet': 'quiet-chamber',
  'clear choice': 'decision-fork',
  'clear speech': 'spoken-arc',
  'bright mood': 'rising-arcs',
  'good name': 'balanced-inscription',
  'productive calm': 'calm-lattice',
}

const TAG_RULES: Array<[RegExp, string, number]> = [
  [/\bears?\b|\bhearing\b|\bauditory\b/, 'hearing', 4],
  [/\bvision\b|\bsight\b|\bimagin|\bpicture\b|\bscene\b/, 'vision', 4],
  [/\bplan\b|\border\b|\bsequen|\bprepared\b/, 'order', 3],
  [/\bincome\b|\bprovision\b|\bresource\b|\bsurplus\b|\bexchange\b|\bclient\b/, 'provision', 4],
  [/\bknee\b|\bjoint\b|\bmobility\b|\bankle\b|\bwrist\b|\bhip\b|\bshoulder\b/, 'joint', 4],
  [/\bgrief\b|\bsorrow\b|\bloss\b/, 'grief', 4],
  [/\bmemory\b|\brecall\b/, 'memory', 4],
  [/\bspeech\b|\bvoice\b|\blanguage\b|\bword\b/, 'speech', 4],
  [/\bchoice\b|\bdecision\b|\bdiscern\b/, 'choice', 4],
  [/\bmood\b|\bjoy\b|\bbright\b|\bhappi|\blightness\b/, 'bright', 3],
  [/\bname\b|\breputation\b|\bhonor\b/, 'name', 4],
  [/\bproductiv\b|\bwork\b/, 'work', 3],
  [/\bheart\b|\bpulse\b|\bcirculat|\bvascular\b|\bcapillar\b/, 'circulation', 4],
  [/\bbreath\b|\blung\b|\bairway\b|\binhale\b|\bexhale\b|\brib\b/, 'breath', 4],
  [/\bposture\b|\bneck\b|\bspine\b|\bupright\b|\bcarriage\b/, 'posture', 4],
  [/\bstrength\b|\bmuscle\b|\bgrip\b|\bendurance\b|\blift\b/, 'strength', 3],
  [/\brecover\b|\brepair\b|\brebound\b|\bstrain\b/, 'recovery', 3],
  [/\bcourage\b|\bbrave\b|\bbold\b|\bheartened\b/, 'courage', 4],
  [/\bgratitude\b|\bthank\b|\bgift\b/, 'gratitude', 3],
  [/\btrust\b|\blove\b|\bcompanion\b|\bwelcome\b|\brelationship\b/, 'bond', 3],
  [/\battention\b|\bfocus\b|\bnotice\b/, 'attention', 3],
  [/\blearn\b|\bstudy\b|\bskill\b|\bmastery?\b/, 'learning', 3],
  [/\bdirection\b|\bhorizon\b|\bwindow\b|\btiming\b/, 'direction', 3],
  [/\bimmun\b|\blymph\b|\bprotect\b|\bshield\b/, 'protection', 3],
  [/\bskin\b|\bwarmth\b|\bwarm\b/, 'warmth', 2],
  [/\bsleep\b|\bnight\b|\bwake\b|\brest\b/, 'rest', 3],
  [/\blegacy\b|\bfoundation\b|\bfuture\b/, 'legacy', 3],
  [/\bcommunity\b|\bcircle\b|\bpresence\b/, 'community', 3],
  [/\bgrowth\b|\bbranch\b|\bnourish\b/, 'growth', 3],
  [/\bnerve\b|\bsignal\b|\bconnect\b/, 'signal', 3],
  [/\bcrystal\b|\bbone\b|\bstructure\b/, 'structure', 3],
  [/\bknot\b|\bbind\b|\binterlock\b/, 'knot', 3],
  [/\bpath\b|\bmaze\b|\blabyrinth\b/, 'path', 3],
  [/\bcalm\b|\bquiet\b|\bpeace\b|\bsettle\b/, 'calm', 1],
]

function hashText(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
  return hash >>> 0
}

function ink(points: Point[], width: number): V2Stroke {
  return { points, width: Math.min(V3_STROKE_MAX, Math.max(V3_STROKE_MIN, Math.round(width * 100) / 100)) }
}

function line(x0: number, y0: number, x1: number, y1: number, steps = 10): Point[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps
    return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]
  })
}

function arc(cx: number, cy: number, radius: number, start: number, end: number, steps = 18): Point[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = start + ((end - start) * index) / steps
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]
  })
}

function spiral(cx: number, cy: number, inner: number, outer: number, turns: number, steps = 36): Point[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps
    const angle = t * Math.PI * 2 * turns
    const radius = inner + (outer - inner) * t
    return [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]
  })
}

function motif(input: Omit<MotifDefinition, 'constructionId'> & { constructionId?: string }): MotifDefinition {
  return { ...input, constructionId: input.constructionId ?? input.id }
}

export const MOTIFS: MotifDefinition[] = [
  motif({
    id: 'auditory-spiral',
    family: 'anatomical',
    tags: ['hearing'],
    silhouette: 'opening spiral',
    composition: 'asymmetric coil with one resonant arc',
    symmetry: 'asymmetric',
    negativeSpace: 'open center of the coil',
    distinguishing: 'a single expanding spiral, not a branching tree',
    rationale: 'The coil follows the path of sound into the ear and keeps the center open.',
    build: () => [ink(spiral(48, 52, 6, 34, 2.2), PRIMARY), ink(arc(48, 52, 18, 0.4, 2.2, 12), SECONDARY)],
  }),
  motif({
    id: 'resonant-arcs',
    family: 'waveform',
    tags: ['hearing', 'breath', 'calm'],
    silhouette: 'stacked partial waves',
    composition: 'three separated arcs',
    symmetry: 'axial',
    negativeSpace: 'gaps between the arcs',
    distinguishing: 'repeated resonance without a loose single curve',
    rationale: 'Separated arcs show a tone moving through a calm field.',
    build: () => [0, 1, 2].map((index) => ink(arc(50, 28 + index * 22, 26, Math.PI * 0.15, Math.PI * 0.85, 14), index === 1 ? PRIMARY : SECONDARY)),
  }),
  motif({
    id: 'opening-horizon',
    family: 'celestial',
    tags: ['vision', 'direction'],
    silhouette: 'horizon with diverging sightlines',
    composition: 'one baseline and two rays leaving a point',
    symmetry: 'axial',
    negativeSpace: 'the widening field above the horizon',
    distinguishing: 'sightlines that open, not four unrelated vertical strokes',
    rationale: 'The rays leave one point and open toward a horizon, which is expanded perception.',
    build: () => [
      ink(line(18, 74, 82, 74), PRIMARY),
      ink(line(50, 70, 22, 30), SECONDARY),
      ink(line(50, 70, 78, 30), SECONDARY),
      ink(arc(50, 58, 8, Math.PI * 1.15, Math.PI * 1.85, 8), PRIMARY),
    ],
  }),
  motif({
    id: 'ordered-paths',
    family: 'labyrinth',
    tags: ['order', 'calm', 'path'],
    silhouette: 'balanced branching paths',
    composition: 'a stem that splits into two even ascending paths',
    symmetry: 'axial',
    negativeSpace: 'the channel between the branches',
    distinguishing: 'deliberate convergence, not a staircase',
    rationale: 'Equal paths join one stem, so the mark reads as an ordered plan.',
    build: () => [
      ink(line(50, 82, 50, 52), PRIMARY),
      ink(line(50, 52, 22, 24), PRIMARY),
      ink(line(50, 52, 78, 24), PRIMARY),
      ink(line(50, 66, 34, 40), SECONDARY),
      ink(line(50, 66, 66, 40), SECONDARY),
    ],
  }),
  motif({
    id: 'supported-intervals',
    family: 'organic',
    tags: ['provision', 'growth'],
    silhouette: 'rising supported arches',
    composition: 'four arches on upright supports',
    symmetry: 'distributed',
    negativeSpace: 'the openings under each arch',
    distinguishing: 'repeating stable intervals, not one loose vine',
    rationale: 'Each arch repeats at a higher rest and is held by a support, which is sustained provision.',
    build: () => [0, 1, 2, 3].flatMap((index) => {
      const x = 18 + index * 18
      const y = 74 - index * 12
      return [ink(line(x, 82, x, y), SECONDARY), ink(arc(x + 8, y, 8, Math.PI, Math.PI * 2, 10), index === 3 ? PRIMARY : SECONDARY)]
    }),
  }),
  motif({
    id: 'hinge',
    family: 'anatomical',
    tags: ['joint'],
    silhouette: 'articulated angle',
    composition: 'two limbs meeting at an open joint',
    symmetry: 'asymmetric',
    negativeSpace: 'the angle between the limbs',
    distinguishing: 'a joint with a range of motion, not loose crystal shards',
    rationale: 'Two structural limbs meet at one arc, which is the movement of a joint.',
    build: () => [
      ink(line(26, 80, 46, 48), PRIMARY),
      ink(line(46, 48, 78, 22), PRIMARY),
      ink(arc(46, 48, 12, -0.4, 1.3, 10), SECONDARY),
      ink(line(36, 58, 56, 40), SECONDARY),
    ],
  }),
  motif({
    id: 'descending-release',
    family: 'calligraphic',
    tags: ['grief'],
    silhouette: 'descending curve that opens',
    composition: 'one weighted descent and a short releasing tail',
    symmetry: 'asymmetric',
    negativeSpace: 'the open side of the descent',
    distinguishing: 'a fall that resolves, not a closed knot',
    rationale: 'The stroke descends and then opens, which is grief given room to ease.',
    build: () => [
      ink(arc(42, 40, 24, Math.PI * 0.85, Math.PI * 2.15, 20), PRIMARY),
      ink(line(62, 54, 78, 70), SECONDARY),
    ],
  }),
  motif({
    id: 'quiet-chamber',
    family: 'labyrinth',
    tags: ['memory', 'calm'],
    silhouette: 'still enclosure',
    composition: 'an open chamber and one short inner mark',
    symmetry: 'axial',
    negativeSpace: 'the quiet interior',
    distinguishing: 'a held space, not a spiked star',
    rationale: 'The chamber holds one still mark, which is memory at rest.',
    build: () => [
      ink([...line(28, 26, 28, 74), ...line(28, 74, 72, 74).slice(1), ...line(72, 74, 72, 26).slice(1)], PRIMARY),
      ink(line(40, 48, 60, 48, 4), SECONDARY),
      ink(line(44, 60, 56, 60, 4), SECONDARY),
    ],
  }),
  motif({
    id: 'decision-fork',
    family: 'knot',
    tags: ['choice'],
    silhouette: 'a stem dividing into two choices',
    composition: 'one path becomes two unequal routes',
    symmetry: 'asymmetric',
    negativeSpace: 'the gap between the routes',
    distinguishing: 'a real fork, not an interlocked knot',
    rationale: 'One course splits, and the two routes stay separate so a choice is visible.',
    build: () => [
      ink(line(36, 80, 48, 48), PRIMARY),
      ink(line(48, 48, 30, 20), PRIMARY),
      ink(line(48, 48, 76, 28), SECONDARY),
    ],
  }),
  motif({
    id: 'spoken-arc',
    family: 'runic',
    tags: ['speech'],
    silhouette: 'a voice arc over a grounded line',
    composition: 'baseline, spoken arch, and two marks',
    symmetry: 'axial',
    negativeSpace: 'the air under the arch',
    distinguishing: 'speech lifted off a line, not a row of unrelated runes',
    rationale: 'The arch is the spoken phrase and the marks are the words that support it.',
    build: () => [
      ink(line(22, 68, 78, 68), PRIMARY),
      ink(arc(50, 68, 24, Math.PI, Math.PI * 2, 16), PRIMARY),
      ink(line(36, 68, 36, 78, 4), SECONDARY),
      ink(line(64, 68, 64, 78, 4), SECONDARY),
    ],
  }),
  motif({
    id: 'rising-arcs',
    family: 'calligraphic',
    tags: ['bright'],
    silhouette: 'three rising openings',
    composition: 'arcs of increasing lift',
    symmetry: 'distributed',
    negativeSpace: 'the sky inside each arc',
    distinguishing: 'lifted repetition, not a closed mandala',
    rationale: 'Each arc rises a little farther, which is a brightening mood.',
    build: () => [0, 1, 2].map((index) => ink(arc(24 + index * 22, 70 - index * 6, 12 + index * 2, Math.PI, Math.PI * 2, 12), index === 2 ? PRIMARY : SECONDARY)),
  }),
  motif({
    id: 'balanced-inscription',
    family: 'runic',
    tags: ['name'],
    silhouette: 'a stave with balanced marks',
    composition: 'vertical axis and paired side strokes',
    symmetry: 'axial',
    negativeSpace: 'equal space on both sides of the stave',
    distinguishing: 'a name-mark, not a crystal column',
    rationale: 'The stave carries matched marks, which is a name held in balance.',
    build: () => [
      ink(line(50, 18, 50, 82), PRIMARY),
      ink(line(34, 34, 50, 34, 4), SECONDARY),
      ink(line(50, 34, 66, 34, 4), SECONDARY),
      ink(line(30, 58, 50, 58, 4), SECONDARY),
      ink(line(50, 58, 70, 58, 4), SECONDARY),
    ],
  }),
  motif({
    id: 'calm-lattice',
    family: 'labyrinth',
    tags: ['work', 'order', 'calm'],
    silhouette: 'an open four-sided frame',
    composition: 'two uprights and two crossbars leaving the center clear',
    symmetry: 'axial',
    negativeSpace: 'the open center',
    distinguishing: 'a calm working frame, not a dense grid or an anatomical fork',
    rationale: 'The frame organizes the field and leaves the middle quiet, which is productive calm.',
    build: () => [
      ink(line(26, 22, 26, 78), PRIMARY),
      ink(line(74, 22, 74, 78), PRIMARY),
      ink(line(26, 34, 74, 34), SECONDARY),
      ink(line(26, 66, 74, 66), SECONDARY),
      ink(line(26, 66, 50, 48), SECONDARY),
    ],
  }),
  motif({
    id: 'circulation-loop',
    family: 'anatomical',
    tags: ['circulation'],
    silhouette: 'a directed loop',
    composition: 'one almost-closed circulation and a short return',
    symmetry: 'asymmetric',
    negativeSpace: 'the chamber inside the loop',
    distinguishing: 'continuous circulation, not a radial burst',
    rationale: 'The line returns toward its start, which is blood moving and coming back.',
    build: () => [ink(arc(50, 48, 24, 0.4, Math.PI * 2.15, 24), PRIMARY), ink(line(68, 62, 78, 74), SECONDARY)],
  }),
  motif({
    id: 'breath-wave',
    family: 'waveform',
    tags: ['breath', 'calm'],
    silhouette: 'one long breath',
    composition: 'a single wave with a rise and a fall',
    symmetry: 'axial',
    negativeSpace: 'the trough of the breath',
    distinguishing: 'one continuous breath, not parallel ticks',
    rationale: 'The wave rises and settles, which is a breath taken and released.',
    build: () => [ink(Array.from({ length: 25 }, (_, index) => {
      const t = index / 24
      return [16 + t * 68, 46 - Math.sin(t * Math.PI * 2) * 16]
    }), PRIMARY), ink(line(16, 70, 84, 70), SECONDARY)],
  }),
  motif({
    id: 'posture-column',
    family: 'crystalline',
    tags: ['posture', 'structure'],
    silhouette: 'an upright column with braces',
    composition: 'one vertical axis and two short supports',
    symmetry: 'axial',
    negativeSpace: 'the open sides of the column',
    distinguishing: 'upright support, not a fan of shards',
    rationale: 'The column stands and the braces keep it from folding, which is posture.',
    build: () => [
      ink(line(50, 16, 50, 84), PRIMARY),
      ink(line(50, 62, 32, 78), SECONDARY),
      ink(line(50, 62, 68, 78), SECONDARY),
    ],
  }),
  motif({
    id: 'strength-arch',
    family: 'crystalline',
    tags: ['strength'],
    silhouette: 'a bearing arch',
    composition: 'a base and a semicircular support',
    symmetry: 'axial',
    negativeSpace: 'the opening under the arch',
    distinguishing: 'load carried by one arch',
    rationale: 'The arch takes weight down to two feet, which is functional strength.',
    build: () => [ink(line(22, 74, 78, 74), SECONDARY), ink(arc(50, 74, 26, Math.PI, Math.PI * 2, 18), PRIMARY)],
  }),
  motif({
    id: 'recovery-mend',
    family: 'organic',
    tags: ['recovery'],
    silhouette: 'a broken course rejoined',
    composition: 'two separated curves and a short bridge',
    symmetry: 'asymmetric',
    negativeSpace: 'the gap that the bridge crosses',
    distinguishing: 'repair across a break',
    rationale: 'The bridge reconnects a separated line, which is tissue finding itself again.',
    build: () => [
      ink(arc(34, 46, 16, Math.PI * 0.2, Math.PI * 1.2, 12), PRIMARY),
      ink(arc(66, 46, 16, Math.PI * 1.1, Math.PI * 2.1, 12), PRIMARY),
      ink(line(46, 40, 56, 52), SECONDARY),
    ],
  }),
  motif({
    id: 'courage-ascent',
    family: 'elemental',
    tags: ['courage'],
    silhouette: 'an upward chevron on a base',
    composition: 'two rising strokes and a grounded line',
    symmetry: 'axial',
    negativeSpace: 'the open interior of the chevron',
    distinguishing: 'ascent from a stable base',
    rationale: 'The point rises from a wide stance, which is courage that is still grounded.',
    build: () => [
      ink(line(22, 78, 78, 78), SECONDARY),
      ink(line(28, 78, 50, 28), PRIMARY),
      ink(line(72, 78, 50, 28), PRIMARY),
      ink(line(38, 58, 50, 42), SECONDARY),
      ink(line(62, 58, 50, 42), SECONDARY),
    ],
  }),
  motif({
    id: 'gratitude-open',
    family: 'calligraphic',
    tags: ['gratitude'],
    silhouette: 'an open bowl and a rising thanks',
    composition: 'a receiving curve and one upward mark',
    symmetry: 'axial',
    negativeSpace: 'the hollow of the bowl',
    distinguishing: 'reception rather than enclosure',
    rationale: 'The bowl stays open and the inner mark rises, which is a gift noticed.',
    build: () => [ink(arc(50, 42, 26, 0.15, Math.PI - 0.15, 16), PRIMARY), ink(line(50, 58, 50, 28), SECONDARY)],
  }),
  motif({
    id: 'bond-link',
    family: 'knot',
    tags: ['bond'],
    silhouette: 'two linked loops',
    composition: 'a pair of interlocking open rings',
    symmetry: 'axial',
    negativeSpace: 'the shared crossing',
    distinguishing: 'two bodies linked, not one knot piled on itself',
    rationale: 'Each ring passes through the other, which is companionship.',
    build: () => [ink(arc(40, 50, 16, 0.2, Math.PI * 1.85, 18), PRIMARY), ink(arc(60, 50, 16, Math.PI + 0.2, Math.PI * 2.85, 18), PRIMARY)],
  }),
  motif({
    id: 'attention-point',
    family: 'neural',
    tags: ['attention'],
    silhouette: 'lines aimed at one point',
    composition: 'two sighted strokes and a short center',
    symmetry: 'axial',
    negativeSpace: 'the field around the point',
    distinguishing: 'directed notice, not a dendrite tree',
    rationale: 'Both strokes arrive at the same point, which is attention gathering.',
    build: () => [ink(line(22, 24, 46, 50), SECONDARY), ink(line(78, 24, 54, 50), SECONDARY), ink(line(50, 46, 50, 74), PRIMARY)],
  }),
  motif({
    id: 'learning-path',
    family: 'labyrinth',
    tags: ['learning', 'order'],
    silhouette: 'an uneven rising course',
    composition: 'rests of different lengths joined by rises',
    symmetry: 'asymmetric',
    negativeSpace: 'the steps of open space beside the path',
    distinguishing: 'unequal progression, not a regular staircase',
    rationale: 'The rests grow longer as the path rises, which is skill accumulating.',
    build: () => [ink([
      ...line(22, 76, 40, 76),
      ...line(40, 76, 40, 58).slice(1),
      ...line(40, 58, 62, 58).slice(1),
      ...line(62, 58, 62, 36).slice(1),
      ...line(62, 36, 80, 36).slice(1),
    ], PRIMARY)],
  }),
  motif({
    id: 'direction-vector',
    family: 'celestial',
    tags: ['direction'],
    silhouette: 'an open angle toward a point',
    composition: 'two guiding strokes and a separate destination',
    symmetry: 'asymmetric',
    negativeSpace: 'the distance before the destination',
    distinguishing: 'a heading, not a closed constellation',
    rationale: 'The angle aims at a point it does not touch, which is a direction still ahead.',
    build: () => [ink(line(24, 70, 58, 40), PRIMARY), ink(line(24, 70, 62, 62), SECONDARY), ink(arc(76, 30, 4, 0, Math.PI * 2, 10), SECONDARY)],
  }),
  motif({
    id: 'protection-shell',
    family: 'knot',
    tags: ['protection'],
    silhouette: 'an open shell',
    composition: 'a guarding curve around a short upright',
    symmetry: 'axial',
    negativeSpace: 'the sheltered interior',
    distinguishing: 'protection that stays open',
    rationale: 'The curve shelters the inner mark without sealing it.',
    build: () => [ink(arc(48, 50, 28, Math.PI * 0.35, Math.PI * 1.65, 18), PRIMARY), ink(line(48, 38, 48, 66), SECONDARY)],
  }),
  motif({
    id: 'warmth-hearth',
    family: 'elemental',
    tags: ['warmth'],
    silhouette: 'a contained flame over a hearth',
    composition: 'a base and one rising teardrop outline',
    symmetry: 'axial',
    negativeSpace: 'the interior of the flame',
    distinguishing: 'warmth held in a vessel, not a filled shape',
    rationale: 'The outline rises from a base and closes gently, which is warmth kept.',
    build: () => [
      ink(line(28, 76, 72, 76), SECONDARY),
      ink([...arc(50, 58, 14, Math.PI, Math.PI * 2, 12), ...arc(50, 50, 8, 0, Math.PI, 10).slice(1)], PRIMARY),
    ],
  }),
  motif({
    id: 'sleep-crescent',
    family: 'celestial',
    tags: ['rest'],
    silhouette: 'a crescent over a low horizon',
    composition: 'one moon arc and a resting line',
    symmetry: 'axial',
    negativeSpace: 'the night beside the crescent',
    distinguishing: 'rest, not a field of stars',
    rationale: 'The crescent is set above a quiet line, which is night settling.',
    build: () => [ink(arc(50, 42, 22, Math.PI * 0.7, Math.PI * 2.3, 16), PRIMARY), ink(line(24, 74, 76, 74), SECONDARY)],
  }),
  motif({
    id: 'legacy-line',
    family: 'runic',
    tags: ['legacy'],
    silhouette: 'a foundation and one continuing stroke',
    composition: 'a long base and a rising continuation',
    symmetry: 'asymmetric',
    negativeSpace: 'the open future above the base',
    distinguishing: 'continuation from a made foundation',
    rationale: 'The base is already laid and one stroke carries it forward.',
    build: () => [ink(line(18, 70, 82, 70), PRIMARY), ink(line(34, 70, 62, 24), SECONDARY)],
  }),
  motif({
    id: 'exchange-balance',
    family: 'knot',
    tags: ['provision'],
    silhouette: 'a balance',
    composition: 'a post, a beam, and two pans',
    symmetry: 'axial',
    negativeSpace: 'the space under each pan',
    distinguishing: 'reciprocal weight',
    rationale: 'Two equal pans hang from one beam, which is a fair exchange.',
    build: () => [
      ink(line(50, 22, 50, 78), SECONDARY),
      ink(line(24, 34, 76, 34), PRIMARY),
      ink(arc(32, 48, 8, Math.PI, Math.PI * 2, 8), SECONDARY),
      ink(arc(68, 48, 8, Math.PI, Math.PI * 2, 8), SECONDARY),
    ],
  }),
  motif({
    id: 'community-ring',
    family: 'mandala',
    tags: ['community'],
    silhouette: 'one ring and three marks',
    composition: 'a shared circle with spaced members',
    symmetry: 'radial',
    negativeSpace: 'the open middle of the ring',
    distinguishing: 'a gathering, not a dense mandala',
    rationale: 'Three marks stand on one ring and leave the center shared.',
    build: () => [
      ink(arc(50, 50, 24, 0, Math.PI * 2, 28), PRIMARY),
      ...[0, 1, 2].map((index) => {
        const angle = -Math.PI / 2 + (index * Math.PI * 2) / 3
        return ink(line(50 + Math.cos(angle) * 24, 50 + Math.sin(angle) * 24, 50 + Math.cos(angle) * 34, 50 + Math.sin(angle) * 34, 4), SECONDARY)
      }),
    ],
  }),
  motif({
    id: 'mastery-core',
    family: 'mandala',
    tags: ['learning'],
    silhouette: 'a center with three unequal spokes',
    composition: 'a small core and three measured reaches',
    symmetry: 'radial',
    negativeSpace: 'the uneven gaps between spokes',
    distinguishing: 'controlled reach, not a spiked star',
    rationale: 'The spokes differ in length, so mastery is measured rather than explosive.',
    build: () => [
      ink(arc(50, 50, 6, 0, Math.PI * 2, 12), PRIMARY),
      ink(line(50, 50, 50, 22), SECONDARY),
      ink(line(50, 50, 74, 64), SECONDARY),
      ink(line(50, 50, 28, 68), PRIMARY),
    ],
  }),
  motif({
    id: 'rooted-tree',
    family: 'organic',
    tags: ['growth'],
    silhouette: 'a trunk and three branches',
    composition: 'one trunk dividing upward',
    symmetry: 'axial',
    negativeSpace: 'the forks between branches',
    distinguishing: 'growth from a root, not an ear or a spiral',
    rationale: 'The trunk feeds three branches, which is growth. It is not used for hearing.',
    build: () => [
      ink(line(50, 82, 50, 48), PRIMARY),
      ink(line(50, 48, 28, 24), SECONDARY),
      ink(line(50, 48, 50, 18), PRIMARY),
      ink(line(50, 48, 74, 26), SECONDARY),
    ],
  }),
  motif({
    id: 'neural-bridge',
    family: 'neural',
    tags: ['signal'],
    silhouette: 'two nodes and a bridge',
    composition: 'a curved link between two small rings',
    symmetry: 'axial',
    negativeSpace: 'the span between the nodes',
    distinguishing: 'one connection, not a thicket of dendrites',
    rationale: 'Two nodes are joined by one path, which is a signal crossing.',
    build: () => [
      ink(arc(30, 58, 8, 0, Math.PI * 2, 12), SECONDARY),
      ink(arc(70, 40, 8, 0, Math.PI * 2, 12), SECONDARY),
      ink(arc(50, 62, 24, Math.PI * 1.15, Math.PI * 1.9, 12), PRIMARY),
    ],
  }),
  motif({
    id: 'crystal-facet',
    family: 'crystalline',
    tags: ['structure'],
    silhouette: 'one faceted stone',
    composition: 'a rhombus and a single internal facet',
    symmetry: 'axial',
    negativeSpace: 'the two chambers of the facet',
    distinguishing: 'one crystal, not a shard fan',
    rationale: 'A single facet shows structure without scattering into unrelated shards.',
    build: () => [
      ink([...line(50, 18, 76, 50), ...line(76, 50, 50, 82).slice(1), ...line(50, 82, 24, 50).slice(1), ...line(24, 50, 50, 18).slice(1)], PRIMARY),
      ink(line(24, 50, 76, 50), SECONDARY),
    ],
  }),
  motif({
    id: 'knot-eight',
    family: 'knot',
    tags: ['knot', 'bond'],
    silhouette: 'a figure eight',
    composition: 'two stacked loops sharing a crossing',
    symmetry: 'axial',
    negativeSpace: 'the two openings of the eight',
    distinguishing: 'one continuous knot',
    rationale: 'The line crosses itself and returns, which is a bond that holds.',
    build: () => [ink([...arc(50, 36, 14, 0, Math.PI * 2, 18), ...arc(50, 64, 14, 0, Math.PI * 2, 18).slice(1)], PRIMARY)],
  }),
  motif({
    id: 'meander-turn',
    family: 'labyrinth',
    tags: ['path'],
    silhouette: 'a hooked corridor',
    composition: 'one path with three deliberate turns',
    symmetry: 'asymmetric',
    negativeSpace: 'the courts beside the corridor',
    distinguishing: 'a route, not a square spiral copied from a template',
    rationale: 'The path turns and keeps moving, which is a way through.',
    build: () => [ink([
      ...line(22, 24, 70, 24),
      ...line(70, 24, 70, 46).slice(1),
      ...line(70, 46, 34, 46).slice(1),
      ...line(34, 46, 34, 76).slice(1),
      ...line(34, 76, 78, 76).slice(1),
    ], PRIMARY)],
  }),
  motif({
    id: 'wide-sight',
    family: 'celestial',
    tags: ['vision'],
    silhouette: 'an open lens',
    composition: 'two facing arcs and a focal point',
    symmetry: 'axial',
    negativeSpace: 'the field inside the lens',
    distinguishing: 'a lens, not a horizon or a spiral',
    rationale: 'The facing arcs hold a point of attention, which is a scene coming into view.',
    build: () => [ink(arc(50, 50, 22, Math.PI * 0.55, Math.PI * 1.45, 12), PRIMARY), ink(arc(50, 50, 22, Math.PI * 1.55, Math.PI * 2.45, 12), PRIMARY), ink(arc(50, 50, 3, 0, Math.PI * 2, 8), SECONDARY)],
  }),
  motif({
    id: 'channel-flow',
    family: 'waveform',
    tags: ['provision'],
    silhouette: 'two banks of a channel',
    composition: 'parallel courses that bend together',
    symmetry: 'axial',
    negativeSpace: 'the channel between the banks',
    distinguishing: 'a maintained channel, not arches or a balance',
    rationale: 'Two banks keep one course moving, which is provision that continues.',
    build: () => [0, 1].map((index) => ink(Array.from({ length: 18 }, (_, step) => {
      const t = step / 17
      return [18 + t * 64, 40 + index * 20 + Math.sin(t * Math.PI) * 8]
    }), index === 0 ? PRIMARY : SECONDARY)),
  }),
  motif({
    id: 'closed-lids',
    family: 'celestial',
    tags: ['rest'],
    silhouette: 'two resting lids',
    composition: 'a pair of nested shallow arcs',
    symmetry: 'axial',
    negativeSpace: 'the dark between the lids',
    distinguishing: 'closed rest, not a crescent over a horizon',
    rationale: 'The lids settle over one another, which is sleep arriving.',
    build: () => [ink(arc(50, 58, 28, Math.PI * 1.15, Math.PI * 1.85, 14), PRIMARY), ink(arc(50, 48, 20, Math.PI * 1.2, Math.PI * 1.8, 12), SECONDARY)],
  }),
  motif({
    id: 'grounded-courage',
    family: 'elemental',
    tags: ['courage'],
    silhouette: 'a stance and a short upright',
    composition: 'a wide base, two feet, and one rising mark',
    symmetry: 'axial',
    negativeSpace: 'the open air beside the upright',
    distinguishing: 'standing firm, not a chevron',
    rationale: 'The mark rises from a stance that is already planted.',
    build: () => [ink(line(22, 74, 78, 74), PRIMARY), ink(line(32, 74, 32, 58, 4), SECONDARY), ink(line(68, 74, 68, 58, 4), SECONDARY), ink(line(50, 74, 50, 28), PRIMARY)],
  }),
  motif({
    id: 'pulse-marks',
    family: 'anatomical',
    tags: ['circulation'],
    silhouette: 'three pulses on a line',
    composition: 'a carrier line and pulses of different height',
    symmetry: 'distributed',
    negativeSpace: 'the gaps between pulses',
    distinguishing: 'a measured pulse, not a circulation loop',
    rationale: 'The beats repeat along one line, which is a pulse that stays even.',
    build: () => [
      ink(Array.from({ length: 22 }, (_, index) => {
        const t = index / 21
        return [16 + t * 68, 50 - Math.sin(t * Math.PI * 3) * 14]
      }), PRIMARY),
      ink(arc(28, 50, 3, 0, Math.PI * 2, 8), SECONDARY),
      ink(arc(50, 36, 3, 0, Math.PI * 2, 8), SECONDARY),
      ink(arc(72, 50, 3, 0, Math.PI * 2, 8), SECONDARY),
    ],
  }),
  motif({
    id: 'gathered-focus',
    family: 'neural',
    tags: ['attention'],
    silhouette: 'a ring entered by one path',
    composition: 'one approach and a small ring',
    symmetry: 'asymmetric',
    negativeSpace: 'the interior of the ring',
    distinguishing: 'arrival at a focus, not two rays',
    rationale: 'A single path enters a ring and stops, which is notice held in one place.',
    build: () => [ink(line(18, 70, 46, 50), PRIMARY), ink(arc(62, 42, 12, 0, Math.PI * 2, 16), SECONDARY)],
  }),
  motif({
    id: 'kept-mark',
    family: 'runic',
    tags: ['legacy', 'name'],
    silhouette: 'an open cartouche',
    composition: 'three sides of a mark and one inner stroke',
    symmetry: 'axial',
    negativeSpace: 'the open side of the cartouche',
    distinguishing: 'a kept sign, not a stave or a rising diagonal',
    rationale: 'The mark is held on three sides and left open, which is a name still in use.',
    build: () => [ink([...line(30, 24, 30, 76), ...line(30, 76, 70, 76).slice(1), ...line(70, 76, 70, 24).slice(1)], PRIMARY), ink(line(42, 48, 58, 48, 4), SECONDARY)],
  }),
  motif({
    id: 'ease-release',
    family: 'organic',
    tags: ['recovery', 'strength'],
    silhouette: 'a curve that loosens',
    composition: 'a tight arc opening into a longer release',
    symmetry: 'asymmetric',
    negativeSpace: 'the widening release',
    distinguishing: 'letting go of strain, not a bearing arch',
    rationale: 'The stroke starts tight and finishes open, which is a muscle easing.',
    build: () => [ink(arc(40, 46, 16, Math.PI * 0.4, Math.PI * 1.5, 14), PRIMARY), ink(line(52, 58, 78, 72), SECONDARY)],
  }),
  motif({
    id: 'open-link',
    family: 'knot',
    tags: ['bond'],
    silhouette: 'two strokes that nearly meet',
    composition: 'a pair of hooks facing across a gap',
    symmetry: 'axial',
    negativeSpace: 'the gap of consent between the hooks',
    distinguishing: 'an offered link, not two closed rings',
    rationale: 'The hooks face each other and do not lock, which is welcome without capture.',
    build: () => [ink(arc(36, 50, 16, Math.PI * 1.4, Math.PI * 2.5, 12), PRIMARY), ink(arc(64, 50, 16, Math.PI * 0.4, Math.PI * 1.5, 12), PRIMARY)],
  }),
  motif({
    id: 'forward-gap',
    family: 'celestial',
    tags: ['direction'],
    silhouette: 'a broken heading',
    composition: 'two collinear strokes separated by a gap',
    symmetry: 'axial',
    negativeSpace: 'the gap that is still to be crossed',
    distinguishing: 'a heading with distance left, not an angle',
    rationale: 'The course continues after a visible gap, which is the next opening.',
    build: () => [ink(line(16, 50, 40, 50), PRIMARY), ink(line(58, 42, 82, 34), PRIMARY), ink(line(58, 58, 82, 66), SECONDARY)],
  }),
  motif({
    id: 'weighed-choice',
    family: 'knot',
    tags: ['choice'],
    silhouette: 'two unequal weights',
    composition: 'a fulcrum and two stems of different reach',
    symmetry: 'asymmetric',
    negativeSpace: 'the unequal sides',
    distinguishing: 'a weighing, not a path that splits',
    rationale: 'One side reaches farther than the other, which is discernment.',
    build: () => [ink(line(50, 28, 50, 78), SECONDARY), ink(line(50, 36, 24, 52), PRIMARY), ink(line(50, 36, 78, 44), SECONDARY)],
  }),
  motif({
    id: 'lifted-marks',
    family: 'calligraphic',
    tags: ['bright'],
    silhouette: 'three lifts of different height',
    composition: 'separate rising strokes from one quiet ground',
    symmetry: 'distributed',
    negativeSpace: 'the air between the lifts',
    distinguishing: 'brightening intervals, not nested arcs',
    rationale: 'Each mark rises farther than the last, which is mood lifting.',
    build: () => [ink(arc(30, 42, 16, Math.PI * 1.05, Math.PI * 1.95, 10), PRIMARY), ink(arc(50, 34, 18, Math.PI * 1.05, Math.PI * 1.95, 12), PRIMARY), ink(arc(70, 26, 20, Math.PI * 1.05, Math.PI * 1.95, 12), SECONDARY)],
  }),
  motif({
    id: 'held-breath',
    family: 'waveform',
    tags: ['breath', 'calm'],
    silhouette: 'a rise, a hold, and a fall',
    composition: 'three phases of one breath',
    symmetry: 'asymmetric',
    negativeSpace: 'the plateau of the hold',
    distinguishing: 'a breath with a pause, not a sine wave',
    rationale: 'The line rises, stays, and descends, which is a breath that has room.',
    build: () => [ink([...line(18, 68, 34, 32), ...line(34, 32, 62, 32).slice(1), ...line(62, 32, 80, 68).slice(1)], PRIMARY)],
  }),
  motif({
    id: 'perspective-frame',
    family: 'celestial',
    tags: ['vision', 'direction'],
    silhouette: 'a tapering frame',
    composition: 'two sides converging toward an opening',
    symmetry: 'axial',
    negativeSpace: 'the view through the frame',
    distinguishing: 'perspective, not diverging rays on a horizon',
    rationale: 'The sides narrow toward what is ahead, which is an inner scene finding its distance.',
    build: () => [ink(line(24, 22, 40, 78), PRIMARY), ink(line(76, 22, 60, 78), PRIMARY), ink(line(40, 78, 60, 78), SECONDARY)],
  }),
  motif({
    id: 'return-flow',
    family: 'anatomical',
    tags: ['circulation'],
    silhouette: 'a return path',
    composition: 'an outbound stroke and a lower return',
    symmetry: 'asymmetric',
    negativeSpace: 'the space between the going and the return',
    distinguishing: 'a there-and-back course, not a loop or a row of pulses',
    rationale: 'The line goes out and comes back lower, which is circulation completing a round.',
    build: () => [ink(line(18, 62, 46, 28), PRIMARY), ink(line(46, 28, 78, 62), PRIMARY), ink(line(34, 50, 62, 50), SECONDARY)],
  }),
  motif({
    id: 'hearth-glow',
    family: 'elemental',
    tags: ['warmth'],
    silhouette: 'a low glow under a shelf',
    composition: 'a shelf and two short rising warmth marks',
    symmetry: 'axial',
    negativeSpace: 'the open air above the glow',
    distinguishing: 'warmth under a shelf, not a teardrop flame',
    rationale: 'The warmth stays low and contained, which is skin warmth rather than a fire.',
    build: () => [ink(arc(50, 58, 24, Math.PI * 0.15, Math.PI * 0.85, 14), PRIMARY), ink(arc(38, 46, 8, Math.PI * 1.15, Math.PI * 1.9, 8), SECONDARY), ink(arc(62, 46, 8, Math.PI * 1.25, Math.PI * 2, 8), SECONDARY)],
  }),
  motif({
    id: 'brave-gap',
    family: 'elemental',
    tags: ['courage'],
    silhouette: 'a step across a gap',
    composition: 'two shores and one crossing stroke',
    symmetry: 'asymmetric',
    negativeSpace: 'the gap that is crossed',
    distinguishing: 'courage as a crossing, not a chevron or a planted stance',
    rationale: 'One stroke crosses from a short shore to a longer one, which is bravery undertaken.',
    build: () => [ink(line(18, 68, 34, 68), SECONDARY), ink(line(62, 36, 84, 36), PRIMARY), ink(line(34, 68, 62, 36), PRIMARY), ink(arc(48, 46, 8, 0.2, 2.2, 8), SECONDARY)],
  }),
  motif({
    id: 'heading-mark',
    family: 'celestial',
    tags: ['direction'],
    silhouette: 'a mark ahead of its origin',
    composition: 'a small origin and a larger mark set forward',
    symmetry: 'asymmetric',
    negativeSpace: 'the distance between origin and mark',
    distinguishing: 'a destination that is larger than its start',
    rationale: 'The forward mark is the direction already gaining weight.',
    build: () => [ink(arc(28, 62, 6, 0, Math.PI * 2, 10), SECONDARY), ink(line(40, 48, 70, 32), PRIMARY), ink(arc(76, 28, 8, 0, Math.PI * 2, 12), PRIMARY)],
  }),
  motif({
    id: 'name-seal',
    family: 'runic',
    tags: ['name'],
    silhouette: 'a seal broken by one stroke',
    composition: 'a ring and a single name stroke',
    symmetry: 'axial',
    negativeSpace: 'the inside of the seal',
    distinguishing: 'a personal seal, not a stave or a cartouche',
    rationale: 'The ring holds one stroke, which is a name recognized.',
    build: () => [ink(arc(50, 50, 22, 0.4, Math.PI * 1.85, 20), PRIMARY), ink(line(50, 34, 50, 66), SECONDARY)],
  }),
  motif({
    id: 'surplus-mark',
    family: 'organic',
    tags: ['provision'],
    silhouette: 'a store and an overflow',
    composition: 'a basin and a stroke that continues past it',
    symmetry: 'asymmetric',
    negativeSpace: 'the hollow of the basin',
    distinguishing: 'enough and a little more, not a channel or a balance',
    rationale: 'The basin is full and the stroke continues, which is a fair surplus.',
    build: () => [ink(arc(40, 48, 18, 0.2, Math.PI - 0.2, 14), PRIMARY), ink(line(56, 40, 80, 28), SECONDARY)],
  }),
  motif({
    id: 'night-bar',
    family: 'celestial',
    tags: ['rest', 'calm'],
    silhouette: 'a dark bar and a low point',
    composition: 'one heavy rest and a small point beneath it',
    symmetry: 'axial',
    negativeSpace: 'the quiet below the bar',
    distinguishing: 'stillness, not lids or a crescent',
    rationale: 'The bar is the night and the point is what remains awake beneath it.',
    build: () => [ink(line(22, 34, 78, 34), PRIMARY), ink(arc(50, 48, 16, Math.PI * 0.15, Math.PI * 0.85, 12), SECONDARY), ink(arc(50, 66, 3, 0, Math.PI * 2, 8), SECONDARY)],
  }),
  motif({
    id: 'valve-mark',
    family: 'anatomical',
    tags: ['circulation'],
    silhouette: 'a valve in a line',
    composition: 'a carrier and a one-way cusp',
    symmetry: 'asymmetric',
    negativeSpace: 'the open side of the cusp',
    distinguishing: 'a valve, not a loop, pulses, or a return path',
    rationale: 'The cusp lets the line continue one way, which is a heart keeping direction.',
    build: () => [ink(line(18, 50, 46, 50), PRIMARY), ink(line(46, 50, 62, 34), SECONDARY), ink(line(46, 50, 62, 66), SECONDARY), ink(line(62, 50, 84, 50), PRIMARY)],
  }),
  motif({
    id: 'chamber-beat',
    family: 'anatomical',
    tags: ['circulation'],
    silhouette: 'two chambers',
    composition: 'a small chamber feeding a larger one',
    symmetry: 'asymmetric',
    negativeSpace: 'the interior of each chamber',
    distinguishing: 'two chambers, not a single loop',
    rationale: 'The small chamber opens into the larger one, which is the heart moving blood onward.',
    build: () => [ink(arc(34, 50, 10, 0.2, Math.PI * 1.9, 14), SECONDARY), ink(arc(62, 50, 16, 0.3, Math.PI * 1.8, 16), PRIMARY)],
  }),
  motif({
    id: 'raised-guard',
    family: 'elemental',
    tags: ['courage'],
    silhouette: 'a raised guard',
    composition: 'a vertical guard and a diagonal brace',
    symmetry: 'asymmetric',
    negativeSpace: 'the protected side of the guard',
    distinguishing: 'a guard raised, not a chevron, stance, or gap crossing',
    rationale: 'The brace holds the guard up, which is courage that stays available.',
    build: () => [ink(line(58, 22, 58, 78), PRIMARY), ink(line(28, 68, 58, 36), SECONDARY)],
  }),
  motif({
    id: 'steady-step',
    family: 'elemental',
    tags: ['courage'],
    silhouette: 'two forward steps',
    composition: 'a short step and a longer step',
    symmetry: 'asymmetric',
    negativeSpace: 'the landing between the steps',
    distinguishing: 'forward steps, not a planted stance',
    rationale: 'The second step is longer, which is courage that continues.',
    build: () => [ink(line(20, 70, 36, 70), SECONDARY), ink(arc(36, 58, 12, Math.PI * 0.5, Math.PI * 1.5, 8), SECONDARY), ink(line(48, 46, 82, 28), PRIMARY)],
  }),
]

const MOTIF_BY_ID = new Map(MOTIFS.map((entry) => [entry.id, entry]))

export function motifById(id: string) {
  const found = MOTIF_BY_ID.get(id)
  if (!found) throw new Error(`Unknown V3 motif ${id}.`)
  return found
}

function textOf(identity: V2Identity) {
  return `${identity.name} ${identity.category} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
}

export function semanticTags(identity: V2Identity) {
  const text = textOf(identity)
  const weights = new Map<string, number>()
  for (const [pattern, tag, weight] of TAG_RULES) {
    if (pattern.test(text)) weights.set(tag, Math.max(weights.get(tag) ?? 0, weight))
  }
  return weights
}

export function rankMotifs(identity: V2Identity) {
  const weights = semanticTags(identity)
  const anchor = ANCHORS[identity.name.toLowerCase()]
  return MOTIFS.map((entry) => {
    const overlap = entry.tags.reduce((sum, tag) => sum + (weights.get(tag) ?? 0), 0)
    const score = overlap + (entry.id === anchor ? 10 : 0)
    return { motif: entry, score }
  }).sort((left, right) => right.score - left.score || hashText(`${identity.publicCode}|${left.motif.id}`) - hashText(`${identity.publicCode}|${right.motif.id}`))
}

function fit(strokes: V2Stroke[]): V2Stroke[] {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const entry of strokes) {
    for (const [x, y] of entry.points) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  const margin = 150
  const available = 1024 - margin * 2
  const scale = available / Math.max(width, height)
  const originX = margin + (available - width * scale) / 2
  const originY = margin + (available - height * scale) / 2
  return strokes.map((entry) => ({
    width: entry.width,
    points: entry.points.map(([x, y]) => {
      const nextX = originX + (x - minX) * scale
      const nextY = originY + (y - minY) * scale
      return [Math.min(952, Math.max(72, nextX)), Math.min(952, Math.max(72, nextY))] as Point
    }),
  }))
}

export function planFor(identity: V2Identity, motifId?: string, rankIndex = 0): SemanticPlan {
  const ranked = rankMotifs(identity)
  const chosen = motifId ? motifById(motifId) : ranked[Math.min(rankIndex, ranked.length - 1)]!.motif
  const score = ranked.find((entry) => entry.motif.id === chosen.id)?.score ?? 0
  const supporting = ranked.filter((entry) => entry.motif.id !== chosen.id && entry.score > 0).slice(0, 2).map((entry) => entry.motif.id)
  return {
    primaryConcept: identity.name,
    secondaryConcept: identity.category,
    interpretation: identity.description,
    motifId: chosen.id,
    constructionId: chosen.constructionId,
    supportingMotifs: supporting,
    family: chosen.family,
    composition: chosen.composition,
    symmetry: chosen.symmetry,
    lineHierarchy: 'primary strokes carry the motif; secondary strokes support it',
    silhouette: chosen.silhouette,
    complexity: chosen.build().length <= 2 ? 'deliberate-minimal' : 'moderate',
    negativeSpace: chosen.negativeSpace,
    distinguishing: chosen.distinguishing,
    rationale: chosen.rationale,
    semanticConnected: score > 0,
  }
}

export function designForV3(identity: V2Identity, motifId?: string, rankIndex = 0): V3Design {
  const plan = planFor(identity, motifId, rankIndex)
  const strokes = fit(motifById(plan.motifId).build())
  return { code: identity.publicCode, plan, strokes, svg: renderV2Svg(strokes), attempt: rankIndex }
}

function bounds(strokes: V2Stroke[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const entry of strokes) {
    for (const [x, y] of entry.points) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  return { minX, minY, maxX, maxY }
}

function transformStrokes(strokes: V2Stroke[], kind: 'identity' | 'rot90' | 'rot180' | 'rot270' | 'mirror' | 'mirror90' | 'mirror180' | 'mirror270'): V2Stroke[] {
  const box = bounds(strokes)
  const size = Math.max(1, box.maxX - box.minX, box.maxY - box.minY)
  const normalized = strokes.map((entry) => ({
    width: entry.width,
    points: entry.points.map(([x, y]) => {
      const nx = 112 + ((x - box.minX) / size) * 800
      const ny = 112 + ((y - box.minY) / size) * 800
      return [nx, ny] as Point
    }),
  }))
  const spin = kind === 'rot90' || kind === 'mirror90' ? 1 : kind === 'rot180' || kind === 'mirror180' ? 2 : kind === 'rot270' || kind === 'mirror270' ? 3 : 0
  const mirrored = kind.startsWith('mirror')
  return normalized.map((entry) => ({
    width: entry.width,
    points: entry.points.map(([x, y]) => {
      let px = mirrored ? 1024 - x : x
      let py = y
      for (let turn = 0; turn < spin; turn += 1) {
        const nextX = py
        const nextY = 1024 - px
        px = nextX
        py = nextY
      }
      return [px, py] as Point
    }),
  }))
}

function jaccard(left: Uint8Array, right: Uint8Array) {
  let shared = 0
  let union = 0
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index] ?? 0
    const b = right[index] ?? 0
    if (a || b) union += 1
    if (a && b) shared += 1
  }
  return union === 0 ? 1 : shared / union
}

function junctions(strokes: V2Stroke[]) {
  const hits = new Map<string, number>()
  for (const entry of strokes) {
    const ends = [entry.points[0], entry.points[entry.points.length - 1]].filter((point): point is Point => point !== undefined)
    for (const [x, y] of ends) {
      const key = `${Math.round(x / 28)}:${Math.round(y / 28)}`
      hits.set(key, (hits.get(key) ?? 0) + 1)
    }
  }
  return [...hits.values()].filter((count) => count >= 2).length
}

function topologyScore(left: V2Stroke[], right: V2Stroke[]) {
  const strokeSim = 1 - Math.min(1, Math.abs(left.length - right.length) / Math.max(left.length, right.length, 1))
  const leftJoints = junctions(left)
  const rightJoints = junctions(right)
  const jointSim = 1 - Math.min(1, Math.abs(leftJoints - rightJoints) / Math.max(3, leftJoints, rightJoints))
  return Math.round((strokeSim * 0.65 + jointSim * 0.35) * 1000) / 1000
}

export function compareV3(left: { code: string; strokes: V2Stroke[]; family: V2Family }, right: { code: string; strokes: V2Stroke[]; family: V2Family }): V3Similarity {
  const kinds = ['identity', 'rot90', 'rot180', 'rot270', 'mirror', 'mirror90', 'mirror180', 'mirror270'] as const
  let shape = 0
  for (const kind of kinds) {
    shape = Math.max(shape, jaccard(occupancy(transformStrokes(left.strokes, kind), 16), occupancy(transformStrokes(right.strokes, 'identity'), 16)))
  }
  const absolute = jaccard(occupancy(left.strokes, 24), occupancy(right.strokes, 24))
  const topology = topologyScore(left.strokes, right.strokes)
  const at64 = jaccard(occupancy(left.strokes, 64), occupancy(right.strokes, 64))
  const at128 = jaccard(occupancy(left.strokes, 128), occupancy(right.strokes, 128))
  const leftNegative = 1 - (occupancy(transformStrokes(left.strokes, 'identity'), 16).reduce((sum, cell) => sum + cell, 0) / 256)
  const rightNegative = 1 - (occupancy(transformStrokes(right.strokes, 'identity'), 16).reduce((sum, cell) => sum + cell, 0) / 256)
  const negativeSpace = 1 - Math.min(1, Math.abs(leftNegative - rightNegative) / Math.max(0.01, leftNegative, rightNegative))
  const strong = (shape >= 0.72 && topology >= 0.8) || shape >= 0.9
  const exact = absolute >= 0.98 && shape >= 0.9
  const sameFamily = left.family === right.family
  const reason = strong
    ? `${left.code} overlaps ${right.code} by silhouette ${shape.toFixed(2)} and topology ${topology.toFixed(2)}${sameFamily ? ' in the same family' : ''}`
    : sameFamily
      ? `${left.code} shares the ${left.family} family with ${right.code} without a repeated silhouette`
      : `${left.code} is distinct from ${right.code}`
  return {
    strong,
    exact,
    shape: Math.round(shape * 1000) / 1000,
    absolute: Math.round(absolute * 1000) / 1000,
    topology,
    negativeSpace: Math.round(negativeSpace * 1000) / 1000,
    at64: Math.round(at64 * 1000) / 1000,
    at128: Math.round(at128 * 1000) / 1000,
    reason,
    conflictCode: right.code,
  }
}

export function translateStrokes(strokes: V2Stroke[], dx: number, dy: number): V2Stroke[] {
  return strokes.map((entry) => ({ width: entry.width, points: entry.points.map(([x, y]) => [x + dx, y + dy] as Point) }))
}

export function rotateStrokes(strokes: V2Stroke[]): V2Stroke[] {
  return strokes.map((entry) => ({ width: entry.width, points: entry.points.map(([x, y]) => [y, 1024 - x] as Point) }))
}

export function mirrorStrokes(strokes: V2Stroke[]): V2Stroke[] {
  return strokes.map((entry) => ({ width: entry.width, points: entry.points.map(([x, y]) => [1024 - x, y] as Point) }))
}

function readable(strokes: V2Stroke[]) {
  const grid = occupancy(strokes, 128)
  let filled = 0
  let minX = 128
  let minY = 128
  let maxX = 0
  let maxY = 0
  for (let index = 0; index < grid.length; index += 1) {
    if (!grid[index]) continue
    filled += 1
    const x = index % 128
    const y = Math.floor(index / 128)
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const spanX = filled === 0 ? 0 : (maxX - minX) / 128
  const spanY = filled === 0 ? 0 : (maxY - minY) / 128
  const clipped = strokes.some((entry) => entry.points.some(([x, y]) => x < 48 || y < 48 || x > 976 || y > 976))
  const widthOk = strokes.every((entry) => entry.width >= V3_STROKE_MIN && entry.width <= V3_STROKE_MAX)
  const fill = filled / grid.length
  const small = occupancy(strokes, 64).some((cell) => cell === 1)
  return {
    readable: fill >= 0.004 && fill <= 0.22 && Math.max(spanX, spanY) >= 0.45 && Math.min(spanX, spanY) >= 0.12 && !clipped && widthOk && small,
    fill,
    clipped,
    blank: fill < 0.004,
    dense: fill > 0.2,
  }
}

function linesMerge(strokes: V2Stroke[], extra: number) {
  const samples = strokes.map((entry) => entry.points.filter((_, index) => index > 0 && index < entry.points.length - 1))
  for (let left = 0; left < samples.length; left += 1) {
    for (let right = left + 1; right < samples.length; right += 1) {
      const limit = (strokes[left]!.width + strokes[right]!.width) / 2 + extra * 0.2
      let close = 0
      for (const [x0, y0] of samples[left] ?? []) {
        for (const [x1, y1] of samples[right] ?? []) {
          if (Math.hypot(x1 - x0, y1 - y0) < limit) close += 1
        }
      }
      if (close >= 6) return true
    }
  }
  return false
}

export function frameCheck(svg: string, strokes: V2Stroke[]): FrameCheck {
  const outline = outlinePx(4)
  const extra = Math.min(12, Math.max(2, contourUnits(outline) * 0.12))
  const contoured = renderContouredSigil(svg, outline)
  return {
    amplification: 4,
    outlinePx: outline,
    referenceFramePx: 140,
    artworkPx: Math.round(140 * 0.64),
    merged: linesMerge(strokes, extra),
    clipped: !contoured.includes('viewBox="0 0 1024 1024"') || strokes.some((entry) => entry.points.some(([x, y]) => x < 48 || y > 976 || y < 48 || x > 976)),
    contrast: 'one light stroke on the dark assumption frame',
  }
}

function technical(svg: string, strokes: V2Stroke[]) {
  const valid = svg.includes('viewBox="0 0 1024 1024"')
    && svg.includes('<path')
    && !svg.includes('fill="#')
    && !/<(image|img)\b/i.test(svg)
    && !svg.includes('clip-path')
    && strokes.length > 0
    && strokes.every((entry) => entry.width >= V3_STROKE_MIN && entry.width <= V3_STROKE_MAX && entry.points.length > 1)
  return valid
}

export function certifyV3(identities: V2Identity[]): V3Candidate[] {
  const reserved = new Map<string, string>()
  for (const identity of identities) {
    const anchor = ANCHORS[identity.name.toLowerCase()]
    if (anchor && !reserved.has(anchor)) reserved.set(anchor, identity.publicCode)
  }
  const taken = new Set<string>(reserved.keys())
  const kept: V3Design[] = []
  return identities.map((identity) => {
    const ranked = rankMotifs(identity)
    const available = (entry: { motif: MotifDefinition; score: number }) => {
      const owner = reserved.get(entry.motif.id)
      if (owner && owner !== identity.publicCode) return false
      return !taken.has(entry.motif.id) || owner === identity.publicCode
    }
    const positive = ranked.filter((entry) => entry.score > 0 && available(entry))
    const fallback = ranked.filter((entry) => entry.score === 0 && available(entry))
    let design = designForV3(identity, (positive[0] ?? ranked[0])?.motif.id, 0)
    let conflict: V3Similarity | null = null
    let attempt = 0
    for (const choice of [...positive, ...fallback]) {
      if (attempt >= V3_MAX_ATTEMPTS) break
      design = designForV3(identity, choice.motif.id, attempt)
      conflict = null
      for (const other of kept) {
        const report = compareV3(
          { code: design.code, strokes: design.strokes, family: design.plan.family },
          { code: other.code, strokes: other.strokes, family: other.plan.family },
        )
        if (report.strong) {
          conflict = report
          break
        }
      }
      attempt += 1
      if (!conflict) break
    }
    const distinct = conflict === null
    if (distinct) {
      kept.push(design)
      taken.add(design.plan.motifId)
    }
    const read = readable(design.strokes)
    const frame = frameCheck(design.svg, design.strokes)
    const valid = technical(design.svg, design.strokes)
    return {
      code: design.code,
      name: identity.name,
      domain: identity.domain,
      category: identity.category,
      family: design.plan.family,
      motifId: design.plan.motifId,
      constructionId: design.plan.constructionId,
      attempt: Math.max(0, ranked.findIndex((entry) => entry.motif.id === design.plan.motifId)),
      svg: design.svg,
      plan: design.plan,
      gates: {
        semantic: design.plan.semanticConnected ? 'connected' as const : 'semantic_review_required' as const,
        uniqueness: distinct ? 'distinct' as const : 'strong_duplicate' as const,
        readability: read.readable && !frame.merged ? 'readable' as const : 'review' as const,
        technical: valid ? 'valid' as const : 'invalid' as const,
      },
      conflict: conflict?.conflictCode ?? null,
      similarityReason: conflict?.reason ?? null,
      frame,
      reviewStatus: 'needs_review' as const,
    }
  })
}

export function pilotIdentities(identities: V2Identity[]) {
  const selected = selectPilot(identities)
  if (selected.length !== 48) throw new Error(`The V3 pilot must contain 48 concepts, received ${selected.length}.`)
  return selected.map((entry) => entry.identity)
}

export function familyConcentration(candidates: V3Candidate[]) {
  const counts = new Map<string, number>()
  for (const candidate of candidates) counts.set(candidate.family, (counts.get(candidate.family) ?? 0) + 1)
  const largest = [...counts.entries()].sort((left, right) => right[1] - left[1])[0]
  return {
    counts: Object.fromEntries(counts),
    warning: largest && largest[1] > candidates.length * 0.4 ? `${largest[0]} holds ${largest[1]} of ${candidates.length}, which is broad enough to review the keyword routing` : null,
  }
}
