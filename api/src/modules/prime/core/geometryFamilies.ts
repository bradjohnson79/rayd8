import { hashCode, svgHash } from './svg.js'

export const GEOMETRY_FAMILIES = [
  'radial',
  'spiral',
  'branching',
  'waveform',
  'interlocking',
  'crystalline',
  'floral',
  'toroidal',
  'lattice',
  'vertical-axis',
  'horizontal-flow',
  'fractal',
  'mandorla',
  'star',
  'ribbon',
  'contour',
  'polygonal',
  'open',
  'harmonic',
  'organic',
] as const

export type GeometryFamily = (typeof GEOMETRY_FAMILIES)[number]

export interface DesignAdjustments {
  primaryFamily?: GeometryFamily
  secondaryFamily?: GeometryFamily
  subtype?: string
  strokeScale?: number
  spacing?: number
  symmetry?: number
  complexity?: number
  scale?: number
  margin?: number
  instruction?: string
}

export interface SimilarityWarning {
  code: string
  name: string
  signals: string[]
}

export interface DesignPlan {
  publicCode: string
  name: string
  primaryFamily: GeometryFamily
  secondaryFamily: GeometryFamily
  subtype: string
  silhouette: string
  composition: string
  movement: string
  negativeSpace: string
  visualMetaphor: string
  strokeStructure: string
  variant: number
  lean: number
  strokeScale: number
  spacing: number
  complexity: number
  scale: number
  margin: number
  detail: number
  locked: boolean
  avoid: string[]
  similarityWarnings: SimilarityWarning[]
}

interface DesignSource {
  publicCode: string
  name: string
  category: string
  definition?: string
  description?: string
}

interface Stroke {
  points: Array<[number, number]>
  width: number
}

interface NamedPlan {
  primaryFamily: GeometryFamily
  secondaryFamily: GeometryFamily
  subtype: string
  silhouette: string
  composition: string
  movement: string
  negativeSpace: string
  avoid?: string[]
}

const CATEGORY_FAMILY: Record<string, GeometryFamily> = {
  breath: 'waveform',
  circulation: 'branching',
  strength: 'vertical-axis',
  recovery: 'open',
  posture: 'vertical-axis',
  sleep: 'waveform',
  digestion: 'organic',
  joints: 'polygonal',
  senses: 'crystalline',
  immunity: 'lattice',
  skin: 'contour',
  comfort: 'open',
  joy: 'floral',
  peacefulness: 'waveform',
  courage: 'vertical-axis',
  grief: 'waveform',
  love: 'interlocking',
  trust: 'lattice',
  anger: 'radial',
  shame: 'contour',
  gratitude: 'floral',
  hope: 'star',
  awe: 'radial',
  attention: 'crystalline',
  learning: 'branching',
  memory: 'spiral',
  decision: 'crystalline',
  imagination: 'floral',
  discipline: 'vertical-axis',
  language: 'ribbon',
  insight: 'crystalline',
  planning: 'lattice',
  concentration: 'mandorla',
  provision: 'branching',
  work: 'polygonal',
  home: 'lattice',
  relationship: 'interlocking',
  timing: 'harmonic',
  reputation: 'vertical-axis',
  resources: 'lattice',
  direction: 'ribbon',
  community: 'lattice',
  contribution: 'branching',
  protection: 'polygonal',
  legacy: 'vertical-axis',
  exchange: 'horizontal-flow',
  durability: 'lattice',
}

const NAMED: Record<string, NamedPlan> = {
  'Diaphragm Ease': {
    primaryFamily: 'waveform',
    secondaryFamily: 'open',
    subtype: 'expanding-arc',
    silhouette: 'expanding arc and flowing curves',
    composition: 'A broad arc opens upward between two relaxed curves. The breath is the structure.',
    movement: 'gentle outward expansion',
    negativeSpace: 'wide open field above the arc',
    avoid: ['stacked concentric circles', 'a medical lung diagram'],
  },
  'Emotional Radiance': {
    primaryFamily: 'radial',
    secondaryFamily: 'floral',
    subtype: 'uneven-rays',
    silhouette: 'expanding rays and luminous arcs',
    composition: 'Uneven rays leave a small core. Short petal arcs sit between them and never form a ring.',
    movement: 'outward luminous expansion',
    negativeSpace: 'clear gaps between the rays',
    avoid: ['an open sunburst inside a circle', 'a cartoon heart', 'a face', 'concentric rings'],
  },
  'Life Harmony': {
    primaryFamily: 'interlocking',
    secondaryFamily: 'ribbon',
    subtype: 'two-loops',
    silhouette: 'woven interconnected pathways',
    composition: 'Three separate paths cross and join into one figure. Nothing is enclosed by a circle.',
    movement: 'paths meeting and continuing',
    negativeSpace: 'openings inside each crossing',
    avoid: ['concentric circles', 'currency symbols'],
  },
  'Prime Heart': {
    primaryFamily: 'organic',
    secondaryFamily: 'interlocking',
    subtype: 'chambers',
    silhouette: 'balanced chamber structure',
    composition: 'Two chambers sit on a vertical channel, joined by a short flowing path.',
    movement: 'circulation through the chambers',
    negativeSpace: 'open interior of each chamber',
    avoid: ['a conventional cartoon heart icon', 'a medical diagram', 'concentric circles'],
  },
  'Energy Balance': {
    primaryFamily: 'toroidal',
    secondaryFamily: 'waveform',
    subtype: 'twin-loops',
    silhouette: 'two circulating flows',
    composition: 'Two offset loops circulate around a shared center. A single wave crosses the opening.',
    movement: 'continuous circulation',
    negativeSpace: 'the opening inside each loop',
    avoid: ['an explosive sunburst', 'stacked concentric rings', 'a standing figure'],
  },
  'Inner Happiness': {
    primaryFamily: 'star',
    secondaryFamily: 'open',
    subtype: 'five-point',
    silhouette: 'open star with a strong center',
    composition: 'A five-point star stands alone. The center stays open. No enclosing circle.',
    movement: 'upward lift',
    negativeSpace: 'the open center and the gaps between points',
    avoid: ['a closed radiant core', 'a smiley face', 'concentric rings'],
  },
  'Emotional Peace': {
    primaryFamily: 'waveform',
    secondaryFamily: 'horizontal-flow',
    subtype: 'parallel-waves',
    silhouette: 'gentle parallel curves',
    composition: 'Three slow horizontal waves, widely spaced. No angles and no radial spikes.',
    movement: 'horizontal stillness',
    negativeSpace: 'wide bands between the waves',
    avoid: ['aggressive angles', 'excessive radial complexity'],
  },
  'Mental Clarity': {
    primaryFamily: 'crystalline',
    secondaryFamily: 'vertical-axis',
    subtype: 'prism',
    silhouette: 'focused prism',
    composition: 'Facets meet on one vertical axis. Paths converge. Space stays between the facets.',
    movement: 'convergence',
    negativeSpace: 'clear gaps between facets',
    avoid: ['a muddy mandala', 'scattered symbols', 'concentric rings'],
  },
  'Self-Mastery': {
    primaryFamily: 'vertical-axis',
    secondaryFamily: 'polygonal',
    subtype: 'tall-axis',
    silhouette: 'strong central axis',
    composition: 'One tall axis with a few short polygonal braces. No forward chevron and no cage.',
    movement: 'ascent held still',
    negativeSpace: 'open field on both sides of the axis',
    avoid: ['a forward chevron', 'a weapon', 'a crown'],
  },
  'Mental Confidence': {
    primaryFamily: 'vertical-axis',
    secondaryFamily: 'open',
    subtype: 'axis-chevron',
    silhouette: 'upright column and one chevron',
    composition: 'A column stands on a base. One chevron opens forward. It is not enclosed.',
    movement: 'forward stance',
    negativeSpace: 'open space in front of the chevron',
    avoid: ['an enclosing cage', 'a trophy'],
  },
  Prosperity: {
    primaryFamily: 'branching',
    secondaryFamily: 'fractal',
    subtype: 'trunk-fork',
    silhouette: 'expanding branches',
    composition: 'A trunk divides into branches that divide again. Growth is the silhouette.',
    movement: 'outward growth',
    negativeSpace: 'gaps between the branches',
    avoid: ['currency symbols', 'coins', 'dollar signs', 'literal financial promises'],
  },
  'Financial Stability': {
    primaryFamily: 'lattice',
    secondaryFamily: 'horizontal-flow',
    subtype: 'level-grid',
    silhouette: 'grounded lattice',
    composition: 'A level grid sits on a wide base. It does not grow upward into a tree.',
    movement: 'level continuity',
    negativeSpace: 'the regular openings of the grid',
    avoid: ['currency symbols', 'coins', 'dollar signs', 'an expanding growth lattice'],
  },
  'Physical Vitality': {
    primaryFamily: 'organic',
    secondaryFamily: 'horizontal-flow',
    subtype: 'stride',
    silhouette: 'open stride',
    composition: 'Two long paired strokes stride apart from a shared start. This is motion, not a reservoir.',
    movement: 'forward stride',
    negativeSpace: 'the opening between the strides',
    avoid: ['a medical figure', 'a flexing body'],
  },
  'Warm Hands': {
    primaryFamily: 'branching',
    secondaryFamily: 'organic',
    subtype: 'five-reach',
    silhouette: 'five branching pathways',
    composition: 'Five paths leave one palm-like joint. They are not a pair of grounded fans.',
    movement: 'reach into the fingers',
    negativeSpace: 'the splits between the five paths',
    avoid: ['feet', 'a horizontal ground fan'],
  },
  'Warm Feet': {
    primaryFamily: 'radial',
    secondaryFamily: 'horizontal-flow',
    subtype: 'grounded-fans',
    silhouette: 'two grounded fans',
    composition: 'Two short fans stand on one horizontal base. No circle and no five finger paths.',
    movement: 'downward into the ground',
    negativeSpace: 'the gap between the two fans',
    avoid: ['five finger pathways', 'a palm', 'an enclosing circle'],
  },
  'Steady Pulse': {
    primaryFamily: 'harmonic',
    secondaryFamily: 'horizontal-flow',
    subtype: 'close-beats',
    silhouette: 'equal beats on a line',
    composition: 'Even beats sit close together on one horizontal line.',
    movement: 'regular pulse',
    negativeSpace: 'equal short gaps',
    avoid: ['widely separated beats'],
  },
  'Pulse Calm': {
    primaryFamily: 'harmonic',
    secondaryFamily: 'open',
    subtype: 'wide-beats',
    silhouette: 'widely spaced beats',
    composition: 'A few beats rest far apart on a long baseline.',
    movement: 'settled interval',
    negativeSpace: 'the long gaps between beats',
    avoid: ['a tight row of equal dots'],
  },
  'Limb Warmth': {
    primaryFamily: 'organic',
    secondaryFamily: 'contour',
    subtype: 'enveloping',
    silhouette: 'enveloping limb contours',
    composition: 'Two long curves wrap a limb and meet at both ends. Warmth encloses. It does not spray outward as a fan.',
    movement: 'warmth spreading through an extremity',
    negativeSpace: 'the open interior of the wrapped limb',
    avoid: ['a branching fan', 'five finger paths', 'a pathway network'],
  },
  'Blood Warmth': {
    primaryFamily: 'organic',
    secondaryFamily: 'branching',
    subtype: 'vessel',
    silhouette: 'inner vessel and channels',
    composition: 'One inner vessel opens into branching channels. No disc and no rings.',
    movement: 'flow leaving a vessel',
    negativeSpace: 'the open channel between branches',
    avoid: ['a concentric disc', 'a radial wash of identical rings'],
  },
  'Peripheral Flow': {
    primaryFamily: 'branching',
    secondaryFamily: 'open',
    subtype: 'pathway-network',
    silhouette: 'connected outward network',
    composition: 'Separate stations join by paths and stop at short marks inside the margin. Circulation is a network, not a fan.',
    movement: 'outward along connected paths',
    negativeSpace: 'the open gaps between stations',
    avoid: ['a branching fan', 'lines that touch the canvas edge', 'enveloping sleeves'],
  },
  'Skin Warmth': {
    primaryFamily: 'contour',
    secondaryFamily: 'open',
    subtype: 'single-outline',
    silhouette: 'thin surface contour',
    composition: 'One thin irregular contour around an empty interior.',
    movement: 'surface wrapping',
    negativeSpace: 'the quiet interior',
    avoid: ['a solid plate', 'a filled disc'],
  },
  'Deep Rest': {
    primaryFamily: 'waveform',
    secondaryFamily: 'open',
    subtype: 'nested-arcs',
    silhouette: 'descending quiet arcs',
    composition: 'Each arc widens as it descends toward one still point. The arcs are not identical circles.',
    movement: 'descent',
    negativeSpace: 'increasing space under each arc',
    avoid: ['identical concentric circles'],
  },
  'Rib Expansion': {
    primaryFamily: 'vertical-axis',
    secondaryFamily: 'waveform',
    subtype: 'rib-arcs',
    silhouette: 'expanding ribs on an axis',
    composition: 'A vertical axis carries paired arcs that open farther outward on each step. These are ribs, not stacked waves.',
    movement: 'outward expansion from the axis',
    negativeSpace: 'the gaps between the ribs',
    avoid: ['three parallel waves', 'a medical rib cage', 'a central airway channel'],
  },
  'Airway Openness': {
    primaryFamily: 'branching',
    secondaryFamily: 'open',
    subtype: 'central-channel',
    silhouette: 'open central airway',
    composition: 'Two walls branch apart around one clear central channel. The opening is the subject.',
    movement: 'air moving through an open passage',
    negativeSpace: 'the empty channel between the walls',
    avoid: ['three parallel waves', 'rib arcs on an axis', 'a closed tube'],
  },
}

export const COMPOSITION_SUBTYPES: Record<GeometryFamily, readonly string[]> = {
  radial: ['uneven-rays', 'petal-arcs', 'grounded-fans', 'short-burst'],
  spiral: ['opening-coil', 'tight-coil', 'oval-coil', 'reverse-coil'],
  branching: ['trunk-fork', 'five-reach', 'pathway-network', 'central-channel'],
  waveform: ['expanding-arc', 'parallel-waves', 'nested-arcs', 'single-crest'],
  interlocking: ['two-loops', 'three-arcs', 'offset-rings', 'woven-wave'],
  crystalline: ['prism', 'split-facet', 'narrow-prism', 'wide-facet'],
  floral: ['five-petals', 'six-petals', 'seven-petals', 'eight-petals'],
  toroidal: ['twin-loops', 'offset-loops', 'vertical-loops', 'crossed-loops'],
  lattice: ['level-grid', 'shifted-grid', 'leaning-grid', 'open-grid'],
  'vertical-axis': ['tall-axis', 'axis-chevron', 'braced-axis', 'rib-arcs'],
  'horizontal-flow': ['slow-bands', 'wide-bands', 'tight-bands', 'offset-bands'],
  fractal: ['balanced-tree', 'left-lean-tree', 'right-lean-tree', 'short-tree'],
  mandorla: ['lens', 'tall-lens', 'wide-lens', 'offset-lens'],
  star: ['five-point', 'six-point', 'seven-point', 'open-star'],
  ribbon: ['single-band', 'deep-band', 'shallow-band', 'double-bend'],
  contour: ['single-outline', 'layered-outline', 'irregular-outline', 'open-outline'],
  polygonal: ['nested-polygons', 'offset-polygons', 'hex-nest', 'diamond-nest'],
  open: ['broken-arc', 'gapped-arc', 'trailing-arc', 'short-arc'],
  harmonic: ['close-beats', 'wide-beats', 'crossing-waves', 'two-waves'],
  organic: ['chambers', 'stride', 'vessel', 'enveloping'],
}

const FAMILY_MOVEMENT: Record<GeometryFamily, string> = {
  radial: 'outward expansion',
  spiral: 'inward or outward progression',
  branching: 'division and reach',
  waveform: 'flowing oscillation',
  interlocking: 'joining of separate paths',
  crystalline: 'angular convergence',
  floral: 'opening around a center',
  toroidal: 'continuous circulation',
  lattice: 'stable interconnection',
  'vertical-axis': 'ascent and alignment',
  'horizontal-flow': 'level exchange',
  fractal: 'repeated branching',
  mandorla: 'intersection of two arcs',
  star: 'radiating points',
  ribbon: 'one continuous band',
  contour: 'layered outline',
  polygonal: 'angular interlocking',
  open: 'deliberate incompleteness',
  harmonic: 'wave interference',
  organic: 'chambered natural structure',
}

function textOf(input: DesignSource) {
  return `${input.name} ${input.definition ?? ''} ${input.description ?? ''}`.toLowerCase()
}

function familyFromMeaning(input: DesignSource): GeometryFamily {
  const text = textOf(input)
  const rules: Array<[RegExp, GeometryFamily]> = [
    [/spiral|coil|memory/, 'spiral'],
    [/star|hope|joy/, 'star'],
    [/knot|weave|harmony|relationship/, 'interlocking'],
    [/crystal|prism|clarity|focus|decision/, 'crystalline'],
    [/petal|bloom|flower|gratitude/, 'floral'],
    [/torus|circulat|balance/, 'toroidal'],
    [/lattice|grid|stability|trust/, 'lattice'],
    [/branch|tree|growth|prosper|abundance/, 'branching'],
    [/wave|breath|peace|rest|sleep/, 'waveform'],
    [/ribbon|path|direction|language/, 'ribbon'],
    [/fractal/, 'fractal'],
    [/vesica|mandorla|lens/, 'mandorla'],
    [/contour|skin|surface/, 'contour'],
    [/pulse|rhythm|beat|timing/, 'harmonic'],
    [/heart|organ|chamber|digest/, 'organic'],
    [/upright|spine|axis|mastery|posture/, 'vertical-axis'],
    [/exchange|horizon|flow/, 'horizontal-flow'],
  ]
  for (const [pattern, family] of rules) {
    if (pattern.test(text)) return family
  }
  return CATEGORY_FAMILY[input.category] ?? 'open'
}

function secondaryFor(primary: GeometryFamily, category: string): GeometryFamily {
  const partner: Partial<Record<GeometryFamily, GeometryFamily>> = {
    waveform: 'open',
    radial: 'floral',
    interlocking: 'ribbon',
    organic: 'interlocking',
    toroidal: 'waveform',
    star: 'open',
    crystalline: 'vertical-axis',
    'vertical-axis': 'polygonal',
    branching: 'fractal',
    lattice: 'horizontal-flow',
    spiral: 'open',
    floral: 'radial',
    fractal: 'branching',
    mandorla: 'open',
    ribbon: 'horizontal-flow',
    contour: 'open',
    polygonal: 'crystalline',
    open: 'waveform',
    harmonic: 'horizontal-flow',
    'horizontal-flow': 'waveform',
  }
  const next = partner[primary] ?? 'open'
  if (next === primary) return category === 'breath' ? 'open' : 'ribbon'
  return next
}

function leanOf(code: string) {
  return (hashCode(code) % 5) - 2
}

function subtypeFor(family: GeometryFamily, code: string, preferred?: string) {
  const list = COMPOSITION_SUBTYPES[family]
  if (preferred && list.includes(preferred)) return preferred
  return list[Math.abs(hashCode(`${code}:${family}`)) % list.length] ?? list[0]!
}

function familyShortlist(input: DesignSource, primary: GeometryFamily): GeometryFamily[] {
  const text = textOf(input)
  const ranked = GEOMETRY_FAMILIES.filter((family) => family === primary || family === CATEGORY_FAMILY[input.category] || text.includes(family))
  const unique = [...new Set([primary, ...ranked, ...GEOMETRY_FAMILIES])]
  return unique.slice(0, 4)
}

export function designPlanFor(input: DesignSource, variant?: number, adjustments?: DesignAdjustments): DesignPlan {
  const named = adjustments?.primaryFamily ? undefined : NAMED[input.name]
  const primaryFamily = adjustments?.primaryFamily ?? named?.primaryFamily ?? familyFromMeaning(input)
  const secondaryFamily = adjustments?.secondaryFamily ?? named?.secondaryFamily ?? secondaryFor(primaryFamily, input.category)
  const meaning = (input.definition || input.description || input.name).trim()
  const subtype = subtypeFor(primaryFamily, input.publicCode, adjustments?.subtype ?? named?.subtype)
  const silhouette = named?.silhouette ?? `${subtype} ${primaryFamily} structure for ${input.name}`
  const composition = adjustments?.instruction?.trim() || named?.composition || `Let the ${subtype} ${primaryFamily} construction dominate ${input.name}. ${meaning}`
  const movement = named?.movement ?? FAMILY_MOVEMENT[primaryFamily]
  const negativeSpace = named?.negativeSpace ?? 'keep the outer margin empty and do not add a circular frame'
  const subtypeIndex = Math.max(0, COMPOSITION_SUBTYPES[primaryFamily].indexOf(subtype))
  const plan: DesignPlan = {
    publicCode: input.publicCode,
    name: input.name,
    primaryFamily,
    secondaryFamily,
    subtype,
    silhouette,
    composition,
    movement,
    negativeSpace,
    visualMetaphor: `${silhouette}. ${composition}`,
    strokeStructure: '',
    variant: variant ?? (named ? (subtypeIndex % 4) : subtypeIndex % 4),
    lean: adjustments?.symmetry ?? leanOf(input.publicCode),
    strokeScale: adjustments?.strokeScale ?? 1,
    spacing: adjustments?.spacing ?? 1,
    complexity: adjustments?.complexity ?? 2,
    scale: adjustments?.scale ?? 1,
    margin: adjustments?.margin ?? 0,
    detail: named ? 0 : Math.abs(hashCode(input.publicCode)),
    locked: Boolean(named) && !adjustments?.primaryFamily && !adjustments?.subtype,
    avoid: [
      'a generic concentric-circle template',
      'rings with spokes and a central polygon',
      'the same outer circular frame on every concept',
      ...(named?.avoid ?? []),
    ],
    similarityWarnings: [],
  }
  plan.strokeStructure = strokeStructure(plan)
  return plan
}

export function legacyDuplicatePlan(kind: 'waves' | 'fan', code: string = kind): DesignPlan {
  const base = designPlanFor({ publicCode: code, name: kind, category: kind === 'waves' ? 'breath' : 'circulation' }, 0, {
    primaryFamily: kind === 'waves' ? 'waveform' : 'branching',
    subtype: kind === 'waves' ? 'parallel-waves' : 'five-reach',
  })
  const plan = { ...base, subtype: kind === 'waves' ? 'legacy-parallel-waves' : 'legacy-fan', locked: true, silhouette: kind }
  plan.strokeStructure = strokeStructure(plan)
  return plan
}

function shift(points: Array<[number, number]>, lean: number, detail = 0): Array<[number, number]> {
  const dx = lean * 18
  return points.map(([x, y], index) => {
    const bend = detail === 0 ? 0 : Math.sin(index * 0.65 + detail) * (16 + (detail % 5) * 7)
    return [Math.min(860, Math.max(164, x + dx + bend)), Math.min(860, Math.max(164, y))]
  })
}

let strokeDetail = 0

function stroke(points: Array<[number, number]>, width: number, lean: number, detail = strokeDetail): Stroke {
  return { points: shift(points, lean, detail), width }
}

function line(x1: number, y1: number, x2: number, y2: number, steps = 1) {
  const points: Array<[number, number]> = []
  for (let index = 0; index <= steps; index += 1) {
    const t = steps === 0 ? 0 : index / steps
    points.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t])
  }
  return points
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, steps = 28) {
  const points: Array<[number, number]> = []
  for (let index = 0; index <= steps; index += 1) {
    const angle = a0 + ((a1 - a0) * index) / steps
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry])
  }
  return points
}

function wave(y: number, amplitude: number, cycles: number, phase = 0) {
  const points: Array<[number, number]> = []
  for (let index = 0; index <= 42; index += 1) {
    const t = index / 42
    points.push([190 + 644 * t, y + Math.sin(t * Math.PI * 2 * cycles + phase) * amplitude])
  }
  return points
}

function starPoints(points: number, radius: number, spin: number) {
  const drawn: Array<[number, number]> = []
  const step = Math.floor(points / 2)
  let index = 0
  for (let count = 0; count <= points; count += 1) {
    const angle = -Math.PI / 2 + spin + (Math.PI * 2 * index) / points
    drawn.push([512 + Math.cos(angle) * radius, 512 + Math.sin(angle) * radius])
    index = (index + step) % points
  }
  return drawn
}

function silhouetteStrokes(plan: DesignPlan): Stroke[] | null {
  const lean = plan.lean
  strokeDetail = plan.locked ? 0 : plan.detail
  if (plan.subtype === 'legacy-parallel-waves') {
    return [1, 2, 3].map((row) => stroke(wave(300 + row * 110, 28, 2, row), 8, lean))
  }
  if (plan.silhouette === 'gentle parallel curves') {
    return [0, 1, 2].map((row) => stroke(wave(300 + row * 160, row === 1 ? 18 : 28, 1, row * 0.15), row === 1 ? 8 : 12, lean))
  }
  if (plan.subtype === 'legacy-fan') {
    return [0, 1, 2, 3, 4].map((index) => {
      const spread = (index - 2) * 0.35
      return stroke(line(512, 700, 512 + Math.sin(spread) * 210, 700 - Math.cos(spread) * 180, 8), 8, lean)
    })
  }
  if (plan.silhouette === 'expanding ribs on an axis') {
    const axis = stroke(line(512, 250, 512, 790, 8), 12, lean)
    const ribs = [0, 1, 2].flatMap((index) => {
      const y = 360 + index * 130
      const reach = 90 + index * 50
      return [
        stroke(arc(512, y, reach, 28, Math.PI * 0.55, Math.PI * 1.45), 10, lean),
        stroke(arc(512, y, reach, 28, Math.PI * -0.45, Math.PI * 0.45), 10, lean),
      ]
    })
    return [axis, ...ribs]
  }
  if (plan.silhouette === 'open central airway') {
    return [
      stroke([[300, 760], [450, 520], [320, 280]], 12, lean),
      stroke([[724, 760], [574, 520], [704, 280]], 12, lean),
      stroke(line(470, 300, 470, 470, 4), 6, lean),
      stroke(line(554, 300, 554, 470, 4), 6, lean),
    ]
  }
  if (plan.silhouette === 'enveloping limb contours') {
    return [
      stroke(arc(512, 500, 100, 250, Math.PI / 2, Math.PI * 1.5), 12, lean),
      stroke(arc(512, 500, 100, 250, -Math.PI / 2, Math.PI / 2), 12, lean),
      stroke(arc(512, 530, 48, 170, Math.PI / 2, Math.PI * 1.5), 7, lean),
    ]
  }
  if (plan.silhouette === 'connected outward network') {
    const nodes: Array<[number, number]> = [[300, 340], [512, 250], [740, 360], [512, 520], [340, 700], [700, 680]]
    const edges: Array<[number, number]> = [[0, 1], [1, 2], [1, 3], [3, 4], [3, 5], [2, 5]]
    const links = edges.map(([from, to]) => stroke([nodes[from]!, nodes[to]!], 10, lean))
    const ends = [0, 2, 4].map((index) => {
      const [x, y] = nodes[index]!
      return stroke(line(x - 18, y + 16, x + 18, y + 16, 2), 6, lean)
    })
    return [...links, ...ends]
  }
  if (plan.silhouette === 'expanding branches') {
    const branches: Stroke[] = [stroke(line(512, 780, 512, 500, 8), 12, lean)]
    const grow = (x: number, y: number, length: number, angle: number, depth: number) => {
      if (depth === 0) return
      const next: [number, number] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length]
      branches.push(stroke(line(x, y, next[0], next[1], 6), depth > 1 ? 10 : 6, lean))
      grow(next[0], next[1], length * 0.66, angle - 0.55, depth - 1)
      grow(next[0], next[1], length * 0.66, angle + 0.55, depth - 1)
    }
    grow(512, 500, 150, -Math.PI / 2, 3)
    return branches
  }
  if (plan.silhouette === 'five branching pathways') {
    return [0, 1, 2, 3, 4].map((index) => {
      const spread = (index - 2) * 0.28
      return stroke(line(512, 700, 512 + Math.sin(spread) * 180, 700 - Math.cos(spread) * 220, 8), index === 2 ? 12 : 8, lean)
    })
  }
  if (plan.silhouette === 'two grounded fans') {
    return [0, 1].flatMap((fan) => Array.from({ length: 4 }, (_, index) => {
      const angle = Math.PI / 2 + (fan === 0 ? -0.8 : 0.8) + (index - 1.5) * 0.22
      const origin = fan === 0 ? 380 : 644
      return stroke(line(origin, 700, origin + Math.cos(angle) * 150, 700 + Math.sin(angle) * 150, 6), 8, lean)
    })).concat([stroke(line(260, 720, 764, 720, 4), 10, lean)])
  }
  if (plan.silhouette === 'descending quiet arcs') {
    return [0, 1, 2].map((row) => stroke(arc(512, 340 + row * 90, 160 + row * 80, 40 + row * 16, Math.PI * 0.15, Math.PI * 0.85), row === 2 ? 12 : 8, lean))
  }
  if (plan.silhouette === 'inner vessel and channels') {
    return [
      stroke(arc(512, 420, 70, 110, 0, Math.PI * 2), 12, lean),
      stroke(line(470, 520, 340, 700, 6), 8, lean),
      stroke(line(554, 520, 690, 700, 6), 8, lean),
      stroke(line(512, 530, 512, 760, 6), 6, lean),
    ]
  }
  return null
}

function primaryStrokes(plan: DesignPlan): Stroke[] {
  strokeDetail = plan.locked ? 0 : plan.detail
  const special = silhouetteStrokes(plan)
  if (special) return special
  const variant = plan.variant % 4
  const lean = plan.lean
  switch (plan.primaryFamily) {
    case 'waveform':
      if (variant === 1) return [1, 2, 3].map((row) => stroke(wave(300 + row * 110, 28, 2, row), 8, lean))
      if (variant === 2) return [stroke(wave(420, 90, 1, 0.4), 10, lean), stroke(wave(560, 36, 1, 1.2), 6, lean)]
      if (variant === 3) {
        return [0, 1, 2].map((row) => stroke(arc(512, 360 + row * 70, 180 + row * 70, 48 + row * 16, Math.PI * 0.15, Math.PI * 0.85), 8, lean))
      }
      return [
        stroke(arc(512, 560, 280, 150, Math.PI * 1.15, Math.PI * 1.85), 12, lean),
        stroke(arc(512, 620, 220, 70, Math.PI * 1.2, Math.PI * 1.8), 7, lean),
        stroke(arc(430, 640, 70, 36, Math.PI, Math.PI * 2), 6, lean),
      ]
    case 'radial':
      if (variant === 1) {
        return Array.from({ length: 8 }, (_, index) => {
          const angle = (Math.PI * 2 * index) / 8 - Math.PI / 2
          return stroke(arc(512, 512, 260, 90, angle - 0.4, angle + 0.5), 7, lean)
        })
      }
      if (variant === 2) {
        return Array.from({ length: 2 }, (_, fan) =>
          Array.from({ length: 5 }, (_, index) => {
            const angle = Math.PI / 2 + (fan === 0 ? -0.7 : 0.7) + (index - 2) * 0.18
            return stroke(line(512, 700, 512 + Math.cos(angle) * 180, 700 + Math.sin(angle) * 180, 8), 8, lean)
          }),
        ).flat()
      }
      return Array.from({ length: variant === 3 ? 6 : 12 }, (_, index) => {
        const count = variant === 3 ? 6 : 12
        const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count
        const length = variant === 3 ? 300 : 160 + (index % 3) * 70
        return stroke(line(512, 512, 512 + Math.cos(angle) * length, 512 + Math.sin(angle) * length, 10), 12, lean)
      })
    case 'spiral': {
      const points: Array<[number, number]> = []
      const turns = 2.2 + variant * 0.35
      for (let index = 0; index <= 80; index += 1) {
        const t = index / 80
        const angle = t * Math.PI * 2 * turns * (variant % 2 === 0 ? 1 : -1)
        const radius = 30 + t * 250
        points.push([512 + Math.cos(angle) * radius, 512 + Math.sin(angle) * radius * (variant === 2 ? 0.62 : 1)])
      }
      return [stroke(points, 8, lean)]
    }
    case 'branching': {
      const trunk = stroke(line(512, 760, 512, 470, 12), 10, lean)
      const forks = [0, 1, 2, 3, 4].slice(0, variant === 0 ? 5 : variant === 1 ? 4 : 3).map((index, _, list) => {
        const spread = (index - (list.length - 1) / 2) * (0.35 + variant * 0.05)
        const length = variant === 3 ? 150 : 210
        return stroke(line(512, 500, 512 + Math.sin(spread) * length, 500 - Math.cos(spread) * length * 0.85, 10), 7, lean)
      })
      const twigs = variant === 0 ? [] : forks.slice(0, 2).map((fork) => {
        const end = fork.points.at(-1) ?? [512, 400]
        return stroke(line(end[0], end[1], end[0] + 50, end[1] - 70, 6), 5, lean)
      })
      return [trunk, ...forks, ...twigs]
    }
    case 'interlocking':
      if (variant === 1) {
        return [0, 1, 2].map((index) => stroke(arc(390 + index * 120, 512, 90, 150, index % 2 === 0 ? 0 : Math.PI, index % 2 === 0 ? Math.PI * 1.7 : Math.PI * 2.7), 8, lean))
      }
      if (variant === 2) {
        return [0, 1, 2].map((index) => stroke(arc(340 + index * 160, 512, 78, 78, 0.4, Math.PI * 2 - 0.2), 8, lean))
      }
      return [
        stroke(arc(430, 512, 120, 170, 0.4, Math.PI * 2.2), 12, lean),
        stroke(arc(590, 512, 120, 170, Math.PI + 0.4, Math.PI * 3.2), 12, lean),
        stroke(wave(512, 40, 1, 0), 5, lean),
      ]
    case 'crystalline': {
      const apex = [512, 250 + variant * 20] as [number, number]
      const left = [300 - variant * 10, 620] as [number, number]
      const right = [724 + variant * 10, 620] as [number, number]
      const foot = [512, 760] as [number, number]
      return [
        stroke([apex, left, foot, right, apex], 8, lean),
        stroke([apex, foot], 6, lean),
        stroke([left, right], 6, lean),
        stroke([left, [512, 430], right], 5, lean),
      ]
    }
    case 'floral':
      return Array.from({ length: 5 + variant }, (_, index) => {
        const count = 5 + variant
        const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count
        return stroke(arc(512 + Math.cos(angle) * 70, 512 + Math.sin(angle) * 70, 90, 46, angle - 1.2, angle + 1.2), 7, lean)
      })
    case 'toroidal':
      return [
        stroke(arc(430, 512, 150, 210, 0, Math.PI * 2), 10, lean),
        stroke(arc(594, 512, 150, 210, 0, Math.PI * 2), 10, lean),
        stroke(wave(512, 24, 1.5), 5, lean),
      ]
    case 'lattice': {
      const strokes: Stroke[] = []
      const rows = 3 + (variant % 2)
      const cols = 4
      for (let row = 0; row < rows; row += 1) {
        const y = 300 + row * 110
        strokes.push(stroke(line(240, y, 784, y + variant * 8, 8), 6, lean))
      }
      for (let col = 0; col < cols; col += 1) {
        const x = 280 + col * 140
        strokes.push(stroke(line(x, 280, x + (variant === 2 ? 30 : 0), 740, 8), 6, lean))
      }
      return strokes
    }
    case 'vertical-axis':
      return [
        stroke(line(512, 220, 512, 800, 16), 12, lean),
        stroke(line(430, 760, 594, 760, 4), 8, lean),
        stroke(variant === 1 ? line(400, 620, 470, 520, 4).concat(line(470, 520, 620, 470, 4)) : line(440, 420, 584, 420, 4), 6, lean),
      ]
    case 'horizontal-flow':
      return [0, 1, 2].map((row) => stroke(wave(360 + row * 100, 20 + variant * 6, 1, row), 8, lean))
    case 'fractal': {
      const branches: Stroke[] = [stroke(line(512, 780, 512, 520, 10), 9, lean)]
      const grow = (x: number, y: number, length: number, angle: number, depth: number) => {
        if (depth === 0) return
        const next: [number, number] = [x + Math.cos(angle) * length, y + Math.sin(angle) * length]
        branches.push(stroke(line(x, y, next[0], next[1], 6), 5 + depth, lean))
        grow(next[0], next[1], length * 0.62, angle - 0.6, depth - 1)
        grow(next[0], next[1], length * 0.62, angle + 0.6, depth - 1)
      }
      grow(512, 520, 150, -Math.PI / 2 + variant * 0.08, 3)
      return branches
    }
    case 'mandorla':
      return [
        stroke(arc(430, 512, 180, 240, -1.1, 1.1), 9, lean),
        stroke(arc(594, 512, 180, 240, Math.PI - 1.1, Math.PI + 1.1), 9, lean),
      ]
    case 'star':
      return [stroke(starPoints(5 + variant, 250, variant * 0.2), 8, lean)]
    case 'ribbon': {
      const points: Array<[number, number]> = []
      for (let index = 0; index <= 36; index += 1) {
        const t = index / 36
        points.push([200 + t * 620, 512 + Math.sin(t * Math.PI * (1.2 + variant * 0.3)) * 180])
      }
      return [stroke(points, 14, lean)]
    }
    case 'contour':
      return [0, 1, 2].slice(0, variant === 0 ? 1 : 3).map((row) => {
        const radius = 120 + row * 70
        const points = Array.from({ length: 25 }, (_, index) => {
          const angle = (Math.PI * 2 * index) / 24
          const wobble = 1 + Math.sin(angle * 3 + row) * 0.18
          return [512 + Math.cos(angle) * radius * wobble, 512 + Math.sin(angle) * radius * 0.72 * wobble] as [number, number]
        })
        return stroke(points, 6, lean)
      })
    case 'polygonal':
      return [
        stroke([[512, 260], [300, 430], [360, 700], [664, 700], [724, 430], [512, 260]], 8, lean),
        stroke([[512, 360], [400, 640], [624, 640], [512, 360]], 6, lean),
      ]
    case 'open':
      return [
        stroke(arc(512, 512, 230, 180, 0.6 + variant * 0.2, Math.PI * 1.55), 10, lean),
        stroke(line(700, 620, 760, 700, 4), 6, lean),
      ]
    case 'harmonic':
      if (plan.silhouette === 'widely spaced beats') {
        return [0, 1, 2].map((index) => stroke(arc(280 + index * 180, 512, 16, 16, 0, Math.PI * 2, 12), 8, lean)).concat([stroke(line(200, 560, 824, 560, 6), 4, lean)])
      }
      if (plan.silhouette === 'equal beats on a line') {
        return [0, 1, 2, 3, 4].map((index) => stroke(arc(300 + index * 80, 512, 14, 14, 0, Math.PI * 2, 12), 8, lean)).concat([stroke(line(240, 548, 784, 548, 6), 4, lean)])
      }
      return [stroke(wave(460, 50, 3, variant), 7, lean), stroke(wave(560, 34, 2, variant + 1), 7, lean)]
    case 'organic':
      if (plan.silhouette === 'open stride') {
        return [
          stroke(line(420, 760, 300, 360, 12), 10, lean),
          stroke(line(560, 760, 730, 340, 12), 10, lean),
        ]
      }
      return [
        stroke(arc(400, 480, 110, 150, 0, Math.PI * 2), 8, lean),
        stroke(arc(624, 480, 110, 150, 0, Math.PI * 2), 8, lean),
        stroke(line(512, 330, 512, 760, 12), 7, lean),
        stroke(arc(512, 620, 70, 30, 0.2, Math.PI - 0.2), 5, lean),
      ]
    default:
      return [stroke(line(220, 512, 804, 512, 8), 8, lean)]
  }
}

function accentStroke(plan: DesignPlan): Stroke[] {
  if ((plan.complexity ?? 2) <= 0) return []
  if (plan.secondaryFamily === plan.primaryFamily) return []
  if (plan.secondaryFamily === 'open') return []
  if (plan.secondaryFamily === 'floral' && plan.primaryFamily === 'radial') {
    return [0, 1, 2, 3].map((index) => {
      const angle = Math.PI / 4 + (Math.PI * index) / 2
      return stroke(arc(512 + Math.cos(angle) * 40, 512 + Math.sin(angle) * 40, 36, 18, angle - 1, angle + 1), 4, plan.lean)
    })
  }
  if (plan.secondaryFamily === 'waveform') return [stroke(wave(512, 16, 2), 4, plan.lean)]
  if (plan.secondaryFamily === 'horizontal-flow') return [stroke(line(240, 760, 784, 760, 6), 4, plan.lean)]
  return []
}

export function strokesForPlan(plan: DesignPlan): Stroke[] {
  return [...primaryStrokes(plan), ...accentStroke(plan)].filter((entry) => entry.points.length > 1)
}

function presentPoint(x: number, y: number, plan: DesignPlan): [number, number] {
  const scale = Math.min(1.15, Math.max(0.72, (plan.scale || 1) * (0.92 + 0.08 * (plan.spacing || 1))))
  let px = 512 + (x - 512) * scale
  let py = 512 + (y - 512) * scale
  const inset = 120 + Math.round((plan.margin || 0) * 36)
  px = Math.min(1024 - inset, Math.max(inset, px))
  py = Math.min(1024 - inset, Math.max(inset, py))
  return [px, py]
}

function inkWidth(width: number, plan: DesignPlan) {
  const base = width >= 10 ? 36 : width >= 6 ? 22 : 14
  const scale = Math.min(1.6, Math.max(0.75, plan.strokeScale || 1))
  return Math.max(10, Math.round(base * scale))
}

function pathData(points: Array<[number, number]>, plan?: DesignPlan) {
  return points.map(([x, y], index) => {
    const [px, py] = plan ? presentPoint(x, y, plan) : [x, y]
    return `${index === 0 ? 'M' : 'L'}${px.toFixed(1)} ${py.toFixed(1)}`
  }).join(' ')
}

export function renderFamilySvg(plan: DesignPlan) {
  const paths = strokesForPlan(plan).map(
    (entry) => `<path d="${pathData(entry.points, plan)}" fill="none" stroke="#f4f7fb" stroke-width="${inkWidth(entry.width, plan)}"/>`,
  )
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
    '<g fill="none" stroke-linecap="round" stroke-linejoin="round">',
    ...paths,
    '</g>',
    '</svg>',
  ].join('')
}

export function occupancyOf(plan: DesignPlan, cells = 24) {
  const grid = new Uint8Array(cells * cells)
  for (const entry of strokesForPlan(plan)) {
    for (let index = 1; index < entry.points.length; index += 1) {
      const [x0, y0] = entry.points[index - 1]!
      const [x1, y1] = entry.points[index]!
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (1024 / cells)))
      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps
        const x = Math.floor(((x0 + (x1 - x0) * t) / 1024) * cells)
        const y = Math.floor(((y0 + (y1 - y0) * t) / 1024) * cells)
        if (x >= 0 && y >= 0 && x < cells && y < cells) grid[y * cells + x] = 1
      }
    }
  }
  return grid
}

export function silhouetteSimilarity(left: DesignPlan, right: DesignPlan) {
  const a = occupancyOf(left)
  const b = occupancyOf(right)
  let shared = 0
  let either = 0
  for (let index = 0; index < a.length; index += 1) {
    const on = (a[index] ?? 0) + (b[index] ?? 0)
    if (on === 2) shared += 1
    if (on > 0) either += 1
  }
  return either === 0 ? 0 : shared / either
}

export function strokeStructure(plan: DesignPlan) {
  const strokes = strokesForPlan(plan)
  const roles = strokes.map((entry) => (entry.width >= 10 ? 'P' : entry.width >= 6 ? 'S' : 'A')).join('')
  const lengths = strokes.map((entry) => {
    let length = 0
    for (let index = 1; index < entry.points.length; index += 1) {
      const [x0, y0] = entry.points[index - 1]!
      const [x1, y1] = entry.points[index]!
      length += Math.hypot(x1 - x0, y1 - y0)
    }
    return Math.round(length / 80)
  }).join(',')
  return `${strokes.length}:${roles}:${lengths}`
}

function normalizedSignature(plan: DesignPlan) {
  const strokes = strokesForPlan(plan)
  const points = strokes.flatMap((entry) => entry.points)
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of points) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const span = Math.max(maxX - minX, maxY - minY) || 1
  return strokes.map((entry) => entry.points.map(([x, y]) => `${Math.round(((x - minX) / span) * 12)},${Math.round(((y - minY) / span) * 12)}`).join(' ')).join('|')
}

function inkSimilarity(left: DesignPlan, right: DesignPlan) {
  const cells = 32
  const draw = (plan: DesignPlan) => {
    const grid = new Uint8Array(cells * cells)
    for (const entry of strokesForPlan(plan)) {
      const radius = entry.width >= 10 ? 2 : 1
      for (let index = 1; index < entry.points.length; index += 1) {
        const [x0, y0] = entry.points[index - 1]!
        const [x1, y1] = entry.points[index]!
        const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 24))
        for (let step = 0; step <= steps; step += 1) {
          const t = step / steps
          const cx = Math.round((((x0 + (x1 - x0) * t) / 1024) * (cells - 1)))
          const cy = Math.round((((y0 + (y1 - y0) * t) / 1024) * (cells - 1)))
          for (let y = cy - radius; y <= cy + radius; y += 1) {
            for (let x = cx - radius; x <= cx + radius; x += 1) {
              if (x >= 0 && y >= 0 && x < cells && y < cells) grid[y * cells + x] = 1
            }
          }
        }
      }
    }
    return grid
  }
  const a = draw(left)
  const b = draw(right)
  let shared = 0
  let either = 0
  for (let index = 0; index < a.length; index += 1) {
    const on = (a[index] ?? 0) + (b[index] ?? 0)
    if (on === 2) shared += 1
    if (on > 0) either += 1
  }
  return either === 0 ? 0 : shared / either
}

const renderedSvg = new WeakMap<DesignPlan, string>()

function cachedSvg(plan: DesignPlan) {
  const found = renderedSvg.get(plan)
  if (found) return found
  const svg = renderFamilySvg(plan)
  renderedSvg.set(plan, svg)
  return svg
}

export function similaritySignals(left: DesignPlan, right: DesignPlan) {
  const signals: string[] = []
  if (svgHash(cachedSvg(left)) === svgHash(cachedSvg(right))) signals.push('hash')
  if (normalizedSignature(left) === normalizedSignature(right)) signals.push('signature')
  if (silhouetteSimilarity(left, right) >= 0.72) signals.push('silhouette')
  if ((left.strokeStructure || strokeStructure(left)) === (right.strokeStructure || strokeStructure(right))) signals.push('structure')
  if (left.primaryFamily === right.primaryFamily && left.subtype === right.subtype) signals.push('subtype')
  if (signals.length > 0 && inkSimilarity(left, right) >= 0.78) signals.push('raster')
  return signals
}

export function tooSimilar(left: DesignPlan, right: DesignPlan) {
  return similaritySignals(left, right).length >= 2
}

export interface DiversityFlag {
  codes: [string, string]
  names: [string, string]
  reason: string
  similarity: number
  signals: string[]
}

export function planBatchDesigns(concepts: DesignSource[]) {
  const plans: DesignPlan[] = []
  const flags: DiversityFlag[] = []
  const familyCount = new Map<string, number>()
  for (const concept of concepts) {
    let plan = designPlanFor(concept)
    const shortlist = familyShortlist(concept, plan.primaryFamily)
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const crowded = !plan.locked && (familyCount.get(plan.primaryFamily) ?? 0) >= 28
      const conflict = crowded ? undefined : plans.find((other) => tooSimilar(plan, other))
      if (!crowded && !conflict) break
      if (plan.locked) break
      const openFamily = GEOMETRY_FAMILIES.find((family) => (familyCount.get(family) ?? 0) < 28) ?? plan.primaryFamily
      if (!crowded && attempt < 2) {
        const list = COMPOSITION_SUBTYPES[plan.primaryFamily]
        const next = list[(Math.max(0, list.indexOf(plan.subtype)) + 1 + attempt) % list.length]
        plan = designPlanFor(concept, undefined, { primaryFamily: plan.primaryFamily, subtype: next })
      } else {
        plan = designPlanFor(concept, undefined, { primaryFamily: openFamily === plan.primaryFamily ? (shortlist[(attempt + 1) % shortlist.length] ?? openFamily) : openFamily })
      }
    }
    if (!plan.locked && (familyCount.get(plan.primaryFamily) ?? 0) >= 28) {
      const open = GEOMETRY_FAMILIES.find((family) => (familyCount.get(family) ?? 0) < 28)
      if (open) plan = designPlanFor(concept, undefined, { primaryFamily: open })
    }
    const conflict = plans.find((other) => tooSimilar(plan, other))
    if (conflict) {
      const signals = similaritySignals(plan, conflict)
      flags.push({
        codes: [conflict.publicCode, plan.publicCode],
        names: [conflict.name, plan.name],
        reason: `${plan.name} still resembles ${conflict.name} after 4 attempts (${signals.join(', ')}). It was not regenerated again.`,
        similarity: Number(silhouetteSimilarity(plan, conflict).toFixed(2)),
        signals,
      })
      plan = {
        ...plan,
        similarityWarnings: [{ code: conflict.publicCode, name: conflict.name, signals }],
      }
    }
    familyCount.set(plan.primaryFamily, (familyCount.get(plan.primaryFamily) ?? 0) + 1)
    plans.push(plan)
  }
  return { plans, flags }
}

let allocationCache: Map<string, DesignPlan> | null = null

export function allocatedPlanFor(input: DesignSource, catalog: DesignSource[], adjustments?: DesignAdjustments) {
  if (adjustments) return designPlanFor(input, undefined, adjustments)
  if (!allocationCache || allocationCache.size !== catalog.length) {
    allocationCache = new Map(planBatchDesigns(catalog).plans.map((plan) => [plan.publicCode, plan]))
  }
  return allocationCache.get(input.publicCode) ?? designPlanFor(input)
}

export function designRecord(plan: DesignPlan) {
  return {
    primaryFamily: plan.primaryFamily,
    secondaryFamily: plan.secondaryFamily,
    subtype: plan.subtype,
    silhouette: plan.silhouette,
    composition: plan.composition,
    movement: plan.movement,
    strokeStructure: plan.strokeStructure || strokeStructure(plan),
    strokeScale: plan.strokeScale,
    spacing: plan.spacing,
    symmetry: plan.lean,
    complexity: plan.complexity,
    scale: plan.scale,
    margin: plan.margin,
    similarityWarnings: plan.similarityWarnings,
  }
}

const DIVERSITY_PROOF = [
  'Prime Heart',
  'Emotional Radiance',
  'Emotional Peace',
  'Mental Clarity',
  'Prosperity',
  'Life Harmony',
] as const

export function sixSigilDiversityProof(concepts: DesignSource[]) {
  const chosen = DIVERSITY_PROOF.map((name) => concepts.find((entry) => entry.name === name)).filter((entry): entry is DesignSource => Boolean(entry))
  if (chosen.length !== DIVERSITY_PROOF.length) {
    return { ok: false as const, reason: 'The six diversity concepts are not all in the catalog.' }
  }
  const plans = chosen.map((concept) => designPlanFor(concept))
  const families = new Set(plans.map((plan) => plan.primaryFamily))
  if (families.size !== plans.length) {
    return { ok: false as const, reason: 'The six diversity concepts do not use six different primary families.' }
  }
  for (const plan of plans) {
    if (renderFamilySvg(plan).includes('<circle')) {
      return { ok: false as const, reason: `${plan.name} still uses a circular frame.` }
    }
  }
  let closest = 0
  for (let index = 0; index < plans.length; index += 1) {
    for (let other = index + 1; other < plans.length; other += 1) {
      closest = Math.max(closest, silhouetteSimilarity(plans[index]!, plans[other]!))
    }
  }
  if (closest >= 0.45) {
    return { ok: false as const, reason: 'The six diversity silhouettes are still too similar.', similarity: closest }
  }
  return { ok: true as const, families: plans.map((plan) => plan.primaryFamily), similarity: closest }
}
