export const V2_FAMILIES = [
  'organic',
  'crystalline',
  'waveform',
  'celestial',
  'anatomical',
  'neural',
  'labyrinth',
  'knot',
  'runic',
  'elemental',
  'calligraphic',
  'mandala',
] as const

export type V2Family = (typeof V2_FAMILIES)[number]

export const MAX_ATTEMPTS = 8

export interface V2Identity {
  publicCode: string
  name: string
  domain: string
  category: string
  description: string
  keywords: string[]
}

export interface V2Stroke {
  points: Array<[number, number]>
  width: number
}

export interface V2Design {
  code: string
  family: V2Family
  attempt: number
  strokes: V2Stroke[]
  svg: string
  metrics: V2Metrics
}

export interface V2Metrics {
  fill: number
  silhouette: number
  negative: number
  density: number
  hash: string
}

export interface V2Candidate {
  code: string
  name: string
  domain: string
  family: V2Family
  attempt: number
  svg: string
  distinct: boolean
  conflict: string | null
  similarityReason: string | null
  legible: boolean
  blank: boolean
  clipped: boolean
  dense: boolean
  invalid: boolean
}

export interface SimilarityReport {
  exact: boolean
  strong: boolean
  familyTheme: boolean
  silhouette: number
  structure: number
  motif: number
  occupancy: number
  radial: number
  at128: number
  at64: number
  reason: string
  conflictCode: string
}

interface Profile {
  openness: number
  expansion: number
  rhythm: number
  branching: number
  vertical: number
  enclosure: number
  warmth: number
  complexity: number
}

const HINTS: Array<[RegExp, V2Family]> = [
  [/heart|pulse|circulat|blood|vascular|chamber/, 'anatomical'],
  [/breath|lung|inhale|exhale|airway|rib/, 'waveform'],
  [/peace|calm|quiet|soft|ease/, 'calligraphic'],
  [/prosper|growth|branch|wealth|nourish/, 'organic'],
  [/protect|shield|barrier|defense|guard|home|shelter/, 'knot'],
  [/focus|clarity|mind|thought|attent/, 'labyrinth'],
  [/star|orbit|cosmic|sky|light/, 'celestial'],
  [/nerve|neural|signal|connect/, 'neural'],
  [/crystal|bone|spine|structur|joint/, 'crystalline'],
  [/voice|word|script|name|sign/, 'runic'],
  [/flame|water|earth|wind|fire|stone/, 'elemental'],
  [/harmon|mandala|balance|unity/, 'mandala'],
]

function hashText(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash = Math.imul(hash ^ value.charCodeAt(index), 16777619)
  }
  return hash >>> 0
}

function rng(seed: number) {
  let state = seed || 1
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function clamp01(value: number) {
  return Math.min(1, Math.max(0, value))
}

function clampPoint(x: number, y: number): [number, number] {
  return [Math.min(952, Math.max(72, x)), Math.min(952, Math.max(72, y))]
}

function line(x0: number, y0: number, x1: number, y1: number, steps = 8): Array<[number, number]> {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps
    return clampPoint(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
  })
}

function poly(points: Array<[number, number]>): Array<[number, number]> {
  return points.map(([x, y]) => clampPoint(x, y))
}

function arc(cx: number, cy: number, rx: number, ry: number, turns: number, phase: number, steps = 24): Array<[number, number]> {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const angle = phase + (Math.PI * 2 * turns * index) / steps
    return clampPoint(cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry)
  })
}

const SOURCE_STROKE_MIN = 1.15
const SOURCE_STROKE_MAX = 3.4
export const STROKE_MIN = 2.5
export const STROKE_MAX = 6

function stroke(points: Array<[number, number]>, width: number): V2Stroke {
  const source = Math.min(SOURCE_STROKE_MAX, Math.max(SOURCE_STROKE_MIN, width))
  const mapped = STROKE_MIN + ((source - SOURCE_STROKE_MIN) / (SOURCE_STROKE_MAX - SOURCE_STROKE_MIN)) * (STROKE_MAX - STROKE_MIN)
  return { points, width: Math.round(mapped * 100) / 100 }
}

function profileFor(identity: V2Identity): Profile {
  const text = `${identity.name} ${identity.category} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
  const hit = (pattern: RegExp, weight = 0.62) => (pattern.test(text) ? weight : 0)
  return {
    openness: clamp01(0.28 + hit(/clarit|open|space|quiet|calm|vision|clean|still/) - hit(/dense|barrier|shield|guard/, 0.25)),
    expansion: clamp01(0.22 + hit(/grow|prosper|abund|expand|radiant|wealth|nourish|multiply/)),
    rhythm: clamp01(0.18 + hit(/pulse|breath|rhythm|wave|timing|cycle|heart/)),
    branching: clamp01(0.2 + hit(/branch|nerve|capillar|tree|community|circulat|connect/)),
    vertical: clamp01(0.32 + hit(/upright|spine|stand|posture|path|direction|neck|column/)),
    enclosure: clamp01(0.16 + hit(/protect|shield|home|shelter|boundar|safe|guard|barrier/)),
    warmth: clamp01(0.2 + hit(/warm|flame|heart|blood|joy|love|hearth/)),
    complexity: clamp01(identity.keywords.length / 8 + identity.description.length / 220),
  }
}

function constructionMode(_seed: number, attempt: number, count = 4) {
  return attempt % count
}

function buildOrganic(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const rootX = 220 + (seed % 7) * 70
  const rootY = 880 - Math.round(profile.vertical * 40)
  const reach = 460 + Math.round(profile.expansion * 180)
  const forks = 3 + Math.round(profile.branching * 3) + (mode === 2 ? 2 : 0)
  if (mode === 1) {
    const cells: V2Stroke[] = []
    let x = rootX
    let y = rootY
    for (let index = 0; index < forks + 1; index += 1) {
      const nextX = x + (index % 2 === 0 ? 70 : -40) + random() * 30
      const nextY = y - (70 + profile.expansion * 30)
      cells.push(stroke(arc(x, y, 26 + random() * 10, 18, 0.72, random() * 2, 14), index === 0 ? 2.4 : 1.4))
      cells.push(stroke(line(x, y, nextX, nextY, 4), 1.3))
      x = nextX
      y = nextY
    }
    return cells
  }
  if (mode === 3) {
    const points = Array.from({ length: 28 }, (_, index) => {
      const t = index / 27
      const angle = t * Math.PI * 2.6
      const radius = 36 + t * 300
      return clampPoint(280 + Math.cos(angle) * radius, 760 - t * 460 + Math.sin(angle) * radius * 0.28)
    })
    return [stroke(points, 2.4)]
  }
  if (mode === 2) {
    const stems = 4 + Math.round(profile.branching * 2)
    return Array.from({ length: stems }, (_, index) => {
      const x = 160 + index * 140
      const height = 80 + (index % 2 === 0 ? 160 : 70) + profile.expansion * 40
      return stroke(line(x, 760, x + (index - stems / 2) * 18, 760 - height, 6), index % 2 === 0 ? 2.2 : 1.35)
    })
  }
  const crownX = rootX + (random() - 0.5) * 120
  const crownY = rootY - reach
  const trunk = stroke(line(rootX, rootY, crownX, crownY, 16), 2.5)
  const branches = Array.from({ length: forks }, (_, index) => {
    const t = (index + 1) / (forks + 1)
    const x = rootX + (crownX - rootX) * t
    const y = rootY + (crownY - rootY) * t
    const side = index % 2 === 0 ? 1 : -1
    const length = 60 + profile.expansion * 90 + (mode === 2 ? 40 : 0)
    const lift = 10 + profile.vertical * 50
    return stroke(line(x, y, x + side * length, y - lift, 7), index % 2 === 0 ? 1.7 : 1.25)
  })
  return [trunk, ...branches]
}

function buildCrystalline(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const originX = 180 + (seed % 5) * 120
  const originY = 760 - (seed % 4) * 80
  if (mode === 1) {
    const count = 4 + Math.round(profile.complexity * 2)
    return Array.from({ length: count }, (_, index) => {
      const y = 220 + index * (90 + profile.openness * 20)
      const x = originX + (index % 2 === 0 ? 0 : 70) + random() * 20
      const w = 28 + random() * 24
      const h = 50 + profile.vertical * 30
      return stroke(poly([[x, y + h], [x + w, y], [x + w * 1.4, y + h * 0.5], [x + w * 0.3, y + h * 1.15]]), 1.5)
    })
  }
  if (mode === 2) {
    const count = 4 + (seed % 3)
    return Array.from({ length: count }, (_, index) => {
      const x = 160 + index * 140 + random() * 20
      const y = 700 - index * 80 - profile.expansion * 40
      const len = 80 + random() * 70
      return stroke(poly([[x, y], [x + len, y - len * 0.35], [x + len * 0.45, y - len]]), 1.6)
    })
  }
  if (mode === 3) {
    const height = 460 + profile.vertical * 60
    const shaft = stroke(poly([[originX, originY], [originX + 28, originY - height], [originX + 78, originY - height * 0.15], [originX + 16, originY]]), 2)
    const facet = stroke(line(originX + 18, originY - 30, originX + 46, originY - height * 0.72, 5), 1.3)
    return [shaft, facet]
  }
  const axes = [0.4, 1.2, 2.1].map((angle) => angle + random() * 0.4)
  const facets = axes.flatMap((angle, index) => {
    const length = 120 + profile.expansion * 160 + index * 30
    const tip: [number, number] = [originX + Math.cos(angle) * length, originY - Math.sin(angle) * length]
    const side: [number, number] = [originX + Math.cos(angle + 0.45) * length * 0.45, originY - Math.sin(angle + 0.45) * length * 0.45]
    return [
      stroke(poly([[originX, originY], tip, side]), 1.7),
      stroke(line(originX, originY, tip[0]!, tip[1]!, 6), 1.2),
    ]
  })
  return facets
}

function buildWaveform(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const waves = 2 + Math.round(profile.rhythm * 2)
  const freq = 0.35 + (seed % 5) * 0.08 + profile.rhythm * 0.2
  if (mode === 1) {
    return Array.from({ length: waves }, (_, band) => {
      const x = 240 + band * (90 + profile.openness * 30)
      const points = Array.from({ length: 28 }, (_, index) => {
        const y = 140 + index * 26
        const wave = Math.sin(index * freq + band + random()) * (24 + profile.rhythm * 36)
        return clampPoint(x + wave, y)
      })
      return stroke(points, band === 0 ? 2.4 : 1.3)
    })
  }
  if (mode === 3) {
    const points = Array.from({ length: 42 }, (_, index) => {
      const t = index / 41
      return clampPoint(140 + t * 760, 720 - t * 480 + Math.sin(t * t * 30) * (24 + profile.rhythm * 36))
    })
    return [stroke(points, 2.3)]
  }
  if (mode === 2) {
    const horizontal = Array.from({ length: 36 }, (_, index) => {
      const t = index / 35
      return clampPoint(120 + t * 780, 512 + Math.sin(index * freq) * (36 + profile.rhythm * 30))
    })
    const vertical = Array.from({ length: 28 }, (_, index) => {
      const t = index / 27
      return clampPoint(512 + Math.sin(index * freq) * 28, 140 + t * 740)
    })
    return [stroke(horizontal, 2.2), stroke(vertical, 1.4)]
  }
  return Array.from({ length: waves }, (_, band) => {
    const y = 280 + band * (120 - profile.enclosure * 30)
    const amp = 28 + profile.rhythm * 50 + (mode === 2 ? Math.sin(band) * 20 : 0)
    const points = Array.from({ length: 36 }, (_, index) => {
      const t = index / 35
      const x = 110 + t * 800
      const envelope = mode === 2 ? Math.sin(t * Math.PI) : 1
      const wave = Math.sin(index * freq + band * 1.7) * amp * envelope
      return clampPoint(x, y + wave)
    })
    return stroke(points, band === 0 ? 2.5 : 1.35)
  })
}

function starMark(x: number, y: number, size: number): V2Stroke {
  return stroke(poly([[x, y - size], [x + size * 0.35, y], [x, y + size], [x - size * 0.35, y], [x, y - size], [x + size, y], [x - size, y]]), 1.4)
}

function buildCelestial(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const cx = 360 + (seed % 6) * 40
  const cy = 420 + (seed % 5) * 30
  if (mode === 1) {
    const count = 5 + Math.round(profile.complexity * 2)
    const stars = Array.from({ length: count }, () => clampPoint(160 + random() * 680, 160 + random() * 680))
    const links = stars.slice(1).map((point, index) => stroke(line(stars[index]![0], stars[index]![1], point[0], point[1], 4), 1.25))
    return [...links, ...stars.map((point) => starMark(point[0], point[1], 16 + profile.expansion * 8))]
  }
  if (mode === 2) {
    const crescent = stroke(arc(cx, cy, 150, 170, 0.62, 0.6, 22), 2.2)
    const companion = starMark(cx + 180, cy - 40, 18)
    const trail = stroke(line(cx + 40, cy + 20, cx + 220, cy + 160, 8), 1.2)
    return [crescent, companion, trail]
  }
  if (mode === 3) {
    const a = clampPoint(cx - 200, cy + 140)
    const b = clampPoint(cx + 20, cy - 220)
    const c = clampPoint(cx + 230, cy + 90)
    return [stroke(poly([a, b, c, a]), 1.4), starMark(a[0], a[1], 22), starMark(b[0], b[1], 16), starMark(c[0], c[1], 18)]
  }
  const orbits = [0, 1].map((index) => stroke(arc(cx + index * 80, cy - index * 30, 90 + index * 70, 50 + index * 24, 0.72, index + random(), 22), index === 0 ? 2 : 1.3))
  const bodies = [0, 1, 2].map((index) => {
    const angle = random() * Math.PI * 1.4
    const radius = 80 + index * 70
    return starMark(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 0.6, 14)
  })
  return [...orbits, ...bodies]
}

function buildAnatomical(seed: number, profile: Profile, attempt: number, text: string): V2Stroke[] {
  const random = rng(seed)
  const bias = /heart|pulse|blood|warm/.test(text) ? 0 : /breath|lung|rib|air/.test(text) ? 1 : /spine|posture|neck|upright/.test(text) ? 2 : 0
  const mode = (constructionMode(seed, attempt) + bias) % 4
  const x = 340 + (seed % 5) * 50
  const y = 360 + (seed % 4) * 20
  if (mode === 1) {
    const ribs = 4 + Math.round(profile.rhythm * 2)
    return Array.from({ length: ribs }, (_, index) => {
      const ry = y - 40 + index * 48
      return stroke(arc(x, ry, 150 + profile.expansion * 40, 22, 0.5, Math.PI, 12), index === 0 ? 2.2 : 1.4)
    })
  }
  if (mode === 2) {
    const segments = 5 + Math.round(profile.vertical * 2)
    return Array.from({ length: segments }, (_, index) => {
      const sy = 180 + index * 110
      const sway = index % 2 === 0 ? 90 : -90
      return stroke(poly([[x + sway, sy], [x + sway + 150, sy + 36], [x + 20, sy + 78]]), 1.8)
    })
  }
  if (mode === 3) {
    const fork = stroke(poly([[x + 40, 800], [x + 40, 430], [x - 90, 210]]), 2)
    const forkB = stroke(line(x + 40, 430, x + 190, 190, 6), 1.6)
    const nodes = [0, 1, 2].map((index) => stroke(arc(x + 40, 720 - index * 150, 16, 16, 1, 0, 10), 1.3))
    return [fork, forkB, ...nodes]
  }
  const left = stroke(arc(x, y, 70, 90, 0.85, 0.4, 18), 2.3)
  const right = stroke(arc(x + 130, y + 10, 64, 84, 0.8, 1.2, 18), 2)
  const vessels = [0, 1, 2].map((index) => stroke(line(x + 60, y + 70, x - 40 + index * 90, 820 - profile.warmth * 40, 8), index === 1 ? 1.8 : 1.25))
  return [left, right, ...vessels]
}

function dendrite(x: number, y: number, angle: number, length: number, depth: number, random: () => number, profile: Profile): V2Stroke[] {
  if (depth <= 0 || length < 36) return []
  const tip = clampPoint(x + Math.cos(angle) * length, y + Math.sin(angle) * length)
  const self = stroke(line(x, y, tip[0], tip[1], 6), depth > 2 ? 2.2 : 1.3)
  const spread = 0.45 + profile.branching * 0.35
  const left = dendrite(tip[0], tip[1], angle - spread, length * (0.62 + random() * 0.08), depth - 1, random, profile)
  const right = dendrite(tip[0], tip[1], angle + spread * 0.8, length * 0.58, depth - 1, random, profile)
  return [self, ...left, ...right]
}

function buildNeural(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const depth = 3 + Math.round(profile.branching * 2)
  if (mode === 1) {
    const left = dendrite(160, 780 - (seed % 3) * 40, -0.8, 180, depth, random, profile)
    const right = dendrite(860, 240 + (seed % 4) * 30, 2.4, 160, depth - 1, random, profile)
    return [...left, ...right]
  }
  if (mode === 2) {
    const start = clampPoint(180 + (seed % 4) * 40, 700)
    const steps = 5 + Math.round(profile.complexity * 2)
    const main: Array<[number, number]> = [start]
    for (let index = 0; index < steps; index += 1) {
      const prev = main.at(-1)!
      main.push(clampPoint(prev[0] + 90 + random() * 20, prev[1] - 80 - profile.vertical * 20))
    }
    const spurs = main.slice(1, -1).map((point, index) => {
      const side = index % 2 === 0 ? 1 : -1
      return stroke(line(point[0], point[1], point[0] + side * (40 + profile.branching * 40), point[1] - 30, 4), 1.2)
    })
    return [stroke(main, 2.3), ...spurs]
  }
  if (mode === 3) {
    const nodes = Array.from({ length: 5 }, (_, index) => clampPoint(170 + index * 155, 430 + (index % 2 === 0 ? 90 : -70)))
    const links = nodes.slice(1).map((point, index) => stroke(line(nodes[index]![0], nodes[index]![1], point[0], point[1], 3), 1.5))
    const rings = nodes.map((point) => stroke(arc(point[0], point[1], 22, 22, 1, 0, 12), 1.8))
    return [...links, ...rings]
  }
  return dendrite(200 + (seed % 6) * 30, 860, -1.15 - random() * 0.3, 200 + profile.expansion * 40, depth, random, profile)
}

function buildLabyrinth(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  if (mode === 3) {
    const points: Array<[number, number]> = [[180, 180]]
    const legs = [240, 170, 190, 130, 150, 90]
    let cursorX = 180
    let cursorY = 180
    for (const [index, leg] of legs.entries()) {
      const dir = index % 4
      if (dir === 0) cursorX += leg
      else if (dir === 1) cursorY += leg
      else if (dir === 2) cursorX -= leg * 0.65
      else cursorY -= leg * 0.35
      points.push(clampPoint(cursorX, cursorY))
    }
    return [stroke(points, 2.2)]
  }
  if (mode === 1) {
    const points: Array<[number, number]> = [[220, 220]]
    let cursorX = 220
    let cursorY = 220
    const legs = [360, 280, 220, 160, 110]
    for (const [index, leg] of legs.entries()) {
      const dir = index % 4
      if (dir === 0) cursorX += leg
      else if (dir === 1) cursorY += leg
      else if (dir === 2) cursorX -= leg
      else cursorY -= leg
      points.push(clampPoint(cursorX, cursorY))
    }
    return [stroke(points, 2.3)]
  }
  let x = 160 + (seed % 5) * 30
  let y = 200 + (seed % 4) * 40
  const points: Array<[number, number]> = [[x, y]]
  const turns = 7 + Math.round(profile.complexity * 4)
  let horizontal = mode !== 1
  for (let index = 0; index < turns; index += 1) {
    const span = 70 + ((seed + index * 17) % 5) * 28 + profile.openness * 20
    if (horizontal) x += index % 2 === 0 ? span : -span * 0.6
    else y += index % 3 === 0 ? span : -span * 0.45
    points.push(clampPoint(x, y))
    horizontal = !horizontal
    if (random() > 0.82) horizontal = !horizontal
  }
  const path = stroke(points, 2.2)
  if (mode === 2) {
    const last = points.at(-1)!
    const branch = stroke(line(last[0], last[1], last[0] + 120, last[1] + 80, 6), 1.3)
    return [path, branch]
  }
  return [path]
}

function buildKnot(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const mode = constructionMode(seed, attempt)
  const x = 300 + (seed % 5) * 40
  const y = 340 + (seed % 4) * 30
  const gap = 18 + profile.openness * 16
  if (mode === 1) {
    const left = stroke(arc(x, y + 80, 70, 120, 0.92, 0.2, 20), 2.3)
    const right = stroke(arc(x + 150, y + 40, 64, 110, 0.9, 1.1, 20), 1.8)
    const link = stroke(line(x + 20, y + 80, x + 140, y + 50, 6), 1.3)
    return [left, right, link]
  }
  if (mode === 2) {
    const strands = [0, 1, 2].map((index) => {
      const points = Array.from({ length: 8 }, (_, step) => clampPoint(x + index * 36 + (step % 2 === 0 ? 0 : 28), 180 + step * 80))
      return stroke(points, index === 1 ? 2.2 : 1.3)
    })
    return strands
  }
  if (mode === 3) {
    const upper = stroke(arc(x + 90, y, 74, 96, 1, 0, 22), 2.2)
    const lower = stroke(arc(x + 90, y + 170, 74, 96, 1, Math.PI, 22), 1.7)
    return [upper, lower]
  }
  const loopA = stroke(poly([[x, y], [x + 180, y - 40], [x + 150, y + 140], [x + gap, y + 80], [x + 40, y]]), 2.4)
  const loopB = stroke(poly([[x + 70, y + 180], [x + 220, y + 40], [x + 80, y - 20], [x + 40, y + 90]]), 1.5)
  return [loopA, loopB]
}

function buildRunic(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const x = 260 + (seed % 8) * 50
  const marks = 3 + Math.round(profile.complexity * 3)
  if (mode === 2) {
    return Array.from({ length: marks }, (_, index) => {
      const y = 200 + index * 90
      const dir = index % 2 === 0 ? 1 : -1
      return stroke(poly([[x, y], [x + dir * 90, y + 40], [x + dir * 40, y + 80]]), 1.7)
    })
  }
  if (mode === 3) {
    return Array.from({ length: marks }, (_, index) => {
      const glyphX = 160 + index * 150
      return stroke(poly([[glyphX, 640], [glyphX + 34, 400], [glyphX + 92, 500], [glyphX + 18, 500]]), 1.8)
    })
  }
  if (mode === 1) {
    const baseline = stroke(line(140, 620, 860, 620, 8), 2.2)
    const hanging = Array.from({ length: marks }, (_, index) => {
      const glyphX = 200 + index * 110
      const kind = (seed + index) % 3
      if (kind === 0) return stroke(poly([[glyphX, 620], [glyphX + 40, 760], [glyphX + 70, 680]]), 1.5)
      if (kind === 1) return stroke(line(glyphX, 620, glyphX + 20, 470, 4), 1.6)
      return stroke(poly([[glyphX, 620], [glyphX - 30, 500], [glyphX + 36, 500]]), 1.4)
    })
    return [baseline, ...hanging]
  }
  const height = 620 - profile.enclosure * 80
  const stave = stroke(line(x, 160, x + 16, 160 + height, 10), 2.6)
  const ticks = Array.from({ length: marks }, (_, index) => {
    const y = 230 + index * (height / (marks + 1))
    const kind = (seed + index) % 3
    const dir = index % 2 === 0 ? 1 : -1
    if (kind === 0) return stroke(line(x, y, x + dir * (70 + random() * 40), y - 46, 3), 1.5)
    if (kind === 1) return stroke(poly([[x, y], [x + dir * 80, y], [x + dir * 40, y - 50]]), 1.4)
    return stroke(line(x, y, x + dir * 60, y + 50, 3), 1.3)
  })
  return [stave, ...ticks]
}

function buildElemental(seed: number, profile: Profile, attempt: number, text: string): V2Stroke[] {
  const random = rng(seed)
  const bias = /flame|fire|warm/.test(text) ? 0 : /water|flow|river|pulse/.test(text) ? 1 : /air|wind|breath/.test(text) ? 2 : /earth|stone|ground|home/.test(text) ? 3 : null
  const forced = bias === null ? constructionMode(seed, attempt) : (bias + attempt) % 4
  const x = 280 + (seed % 6) * 40
  if (forced === 1) {
    const rows = 4 + Math.round(profile.rhythm)
    return Array.from({ length: rows }, (_, index) => stroke(arc(x + index * 16, 260 + index * 90, 180 - index * 12, 28, 0.5, Math.PI, 14), index === 0 ? 2.2 : 1.3))
  }
  if (forced === 2) {
    return [0, 1, 2].map((index) => {
      const y = 240 + index * 140
      const gust = line(160, y, 760, y - 80 - index * 20, 10)
      const curl = arc(760, y - 80, 40, 24, 0.6, 0, 8)
      return stroke([...gust, ...curl], index === 0 ? 2.1 : 1.25)
    })
  }
  if (forced === 3) {
    return Array.from({ length: 5 }, (_, index) => {
      const y = 240 + index * 100
      const breakAt = 200 + ((seed + index) % 5) * 80
      return stroke(poly([[140, y], [breakAt, y + (index % 2 === 0 ? 12 : -8)], [breakAt + 40, y], [860, y + random() * 10]]), 1.6)
    })
  }
  const tongues = 4 + Math.round(profile.warmth * 2)
  return Array.from({ length: tongues }, (_, index) => {
    const base = x - 80 + index * 50
    const height = 180 + ((seed + index * 13) % 5) * 50 + profile.expansion * 80
    return stroke(poly([[base, 800], [base + 20, 800 - height], [base + 50, 800], [base + 28, 800 - height * 0.55]]), index === 2 ? 2.2 : 1.35)
  })
}

function buildCalligraphic(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const random = rng(seed)
  const mode = constructionMode(seed, attempt)
  const x = 200 + (seed % 7) * 40
  const y = 220 + (seed % 4) * 30
  const sweep = 280 + profile.expansion * 160
  if (mode === 1) {
    const loop = stroke(arc(x + 80, y + 180, 90, 120, 0.78, 0.8, 18), 2.8)
    const tail = stroke(line(x + 80, y + 280, x + sweep, y + 420, 8), 1.4)
    return [loop, tail]
  }
  if (mode === 2) {
    return [0, 1, 2].map((index) => {
      const length = [420, 180, 90][index]!
      const start = clampPoint(x + index * 40, y + index * 120)
      return stroke(line(start[0], start[1], start[0] + length, start[1] + (index === 0 ? 80 : -40), 8), index === 0 ? 3 : 1.25)
    })
  }
  if (mode === 3) {
    const slash = stroke(line(x, y + 480, x + sweep, y + 30, 8), 3.1)
    const hook = stroke(arc(x + sweep, y + 30, 40, 28, 0.65, 0.2, 8), 1.4)
    return [slash, hook]
  }
  const stem = Array.from({ length: 18 }, (_, index) => {
    const t = index / 17
    return clampPoint(x + t * 40 + Math.sin(t * 3) * 16, y + t * (360 + profile.vertical * 80))
  })
  const flourish = Array.from({ length: 16 }, (_, index) => {
    const t = index / 15
    return clampPoint(x + 20 + t * sweep, y + 200 - Math.sin(t * Math.PI) * (80 + random() * 20))
  })
  return [stroke(stem, 2.9), stroke(flourish, 1.35)]
}

function buildMandala(seed: number, profile: Profile, attempt: number): V2Stroke[] {
  const mode = constructionMode(seed, attempt)
  const petals = 5 + (seed % 4) + mode
  const cx = 512
  const cy = 512
  const radius = 180 + profile.expansion * 80
  if (mode === 3) {
    const squares = [0, 1, 2].map((index) => {
      const half = 70 + index * 78
      return stroke(poly([[cx - half, cy - half], [cx + half, cy - half], [cx + half, cy + half], [cx - half, cy + half], [cx - half, cy - half]]), index === 0 ? 2.1 : 1.3)
    })
    const spokes = [0, 1, 2, 3].map((index) => {
      const angle = Math.PI / 4 + (Math.PI / 2) * index
      return stroke(line(cx, cy, cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius, 4), 1.35)
    })
    return [...squares, ...spokes]
  }
  const ring = stroke(arc(cx, cy, 70 + mode * 16, 70 + mode * 16, 1, 0, 28), 1.6)
  const marks = Array.from({ length: petals }, (_, index) => {
    const angle = (Math.PI * 2 * index) / petals + mode * 0.2
    const tip: [number, number] = [cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius]
    if (mode === 1) {
      const left: [number, number] = [cx + Math.cos(angle - 0.3) * radius * 0.55, cy + Math.sin(angle - 0.3) * radius * 0.55]
      const right: [number, number] = [cx + Math.cos(angle + 0.3) * radius * 0.55, cy + Math.sin(angle + 0.3) * radius * 0.55]
      return stroke(poly([left, tip, right]), 1.5)
    }
    if (mode === 2) {
      return stroke(poly([[cx, cy], tip, [cx + Math.cos(angle + 0.4) * radius * 0.7, cy + Math.sin(angle + 0.4) * radius * 0.7]]), 1.4)
    }
    return stroke(line(cx, cy, tip[0]!, tip[1]!, 6), index % 2 === 0 ? 2 : 1.25)
  })
  const outer = profile.openness > 0.5 ? [] : [stroke(arc(cx, cy, radius * 0.72, radius * 0.72, 1, 0.4, 28), 1.2)]
  return [ring, ...marks, ...outer]
}

function fitComposition(strokes: V2Stroke[], seed: number, family: V2Family): V2Stroke[] {
  let minX = 1024
  let minY = 1024
  let maxX = 0
  let maxY = 0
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
  const margin = 120
  const available = 1024 - margin * 2
  const scale = available / Math.max(width, height)
  const used = scale
  const drawnW = width * used
  const drawnH = height * used
  const shiftX = family === 'mandala' ? 0 : ((seed % 5) - 2) * 24
  const shiftY = family === 'mandala' ? 0 : ((Math.floor(seed / 5) % 5) - 2) * 24
  const originX = margin + (available - drawnW) / 2 + shiftX
  const originY = margin + (available - drawnH) / 2 + shiftY
  return strokes.map((entry) => ({
    width: entry.width,
    points: entry.points.map(([x, y]) => clampPoint(originX + (x - minX) * used, originY + (y - minY) * used)),
  }))
}

function build(family: V2Family, seed: number, profile: Profile, attempt: number, text: string): V2Stroke[] {
  if (family === 'organic') return buildOrganic(seed, profile, attempt)
  if (family === 'crystalline') return buildCrystalline(seed, profile, attempt)
  if (family === 'waveform') return buildWaveform(seed, profile, attempt)
  if (family === 'celestial') return buildCelestial(seed, profile, attempt)
  if (family === 'anatomical') return buildAnatomical(seed, profile, attempt, text)
  if (family === 'neural') return buildNeural(seed, profile, attempt)
  if (family === 'labyrinth') return buildLabyrinth(seed, profile, attempt)
  if (family === 'knot') return buildKnot(seed, profile, attempt)
  if (family === 'runic') return buildRunic(seed, profile, attempt)
  if (family === 'elemental') return buildElemental(seed, profile, attempt, text)
  if (family === 'calligraphic') return buildCalligraphic(seed, profile, attempt)
  return buildMandala(seed, profile, attempt)
}

function pathData(points: Array<[number, number]>) {
  return points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ')
}

export function renderV2Svg(strokes: V2Stroke[]) {
  const paths = strokes
    .filter((entry) => entry.points.length > 1)
    .map((entry) => `<path d="${pathData(entry.points)}" fill="none" stroke="#f4f7fb" stroke-width="${entry.width.toFixed(2)}"/>`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</g></svg>`
}

export function occupancy(strokes: V2Stroke[], cells: number) {
  const grid = new Uint8Array(cells * cells)
  for (const entry of strokes) {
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

export function metricsFor(strokes: V2Stroke[], cells = 24): V2Metrics {
  const grid = occupancy(strokes, cells)
  let filled = 0
  let minX = cells
  let minY = cells
  let maxX = 0
  let maxY = 0
  for (let index = 0; index < grid.length; index += 1) {
    if (!grid[index]) continue
    filled += 1
    const x = index % cells
    const y = Math.floor(index / cells)
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const fill = filled / grid.length
  const silhouette = filled === 0 ? 0 : ((maxX - minX + 1) * (maxY - minY + 1)) / (cells * cells)
  let hash = 2166136261
  for (const value of grid) hash = Math.imul(hash ^ value, 16777619)
  return { fill, silhouette, negative: 1 - fill, density: fill, hash: (hash >>> 0).toString(16) }
}

const gridCache = new WeakMap<V2Stroke[], Map<number, Uint8Array>>()

function cachedOccupancy(strokes: V2Stroke[], cells: number) {
  let sizes = gridCache.get(strokes)
  if (!sizes) {
    sizes = new Map()
    gridCache.set(strokes, sizes)
  }
  const existing = sizes.get(cells)
  if (existing) return existing
  const grid = occupancy(strokes, cells)
  sizes.set(cells, grid)
  return grid
}

export function shapeSimilarity(left: V2Stroke[], right: V2Stroke[], cells = 12) {
  return gridJaccard(shapeOccupancy(left, cells), shapeOccupancy(right, cells))
}

function shapeOccupancy(strokes: V2Stroke[], cells: number) {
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
  const grid = new Uint8Array(cells * cells)
  const plot = (x: number, y: number) => {
    const column = Math.floor((0.08 + ((x - minX) / width) * 0.84) * cells)
    const row = Math.floor((0.08 + ((y - minY) / height) * 0.84) * cells)
    if (column >= 0 && row >= 0 && column < cells && row < cells) grid[row * cells + column] = 1
  }
  for (const entry of strokes) {
    for (let index = 1; index < entry.points.length; index += 1) {
      const [x0, y0] = entry.points[index - 1]!
      const [x1, y1] = entry.points[index]!
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 12))
      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps
        plot(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)
      }
    }
  }
  return grid
}

function gridJaccard(left: Uint8Array, right: Uint8Array) {
  let inter = 0
  let union = 0
  for (let index = 0; index < left.length; index += 1) {
    if (left[index] === 1 && right[index] === 1) inter += 1
    if (left[index] === 1 || right[index] === 1) union += 1
  }
  return union === 0 ? 1 : inter / union
}

export function similarityAt(left: V2Stroke[], right: V2Stroke[], cells: number) {
  const a = cachedOccupancy(left, cells)
  const b = cachedOccupancy(right, cells)
  let inter = 0
  let union = 0
  for (let index = 0; index < a.length; index += 1) {
    if (a[index] === 1 && b[index] === 1) inter += 1
    if (a[index] === 1 || b[index] === 1) union += 1
  }
  return union === 0 ? 1 : inter / union
}

export function radialSymmetry(strokes: V2Stroke[]) {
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
  const cx = (minX + maxX) / 2
  const cy = (minY + maxY) / 2
  const bins = new Float64Array(120)
  for (const entry of strokes) {
    for (let index = 1; index < entry.points.length; index += 1) {
      const [x0, y0] = entry.points[index - 1]!
      const [x1, y1] = entry.points[index]!
      const length = Math.hypot(x1 - x0, y1 - y0)
      if (length < 1) continue
      const angle = Math.atan2((y0 + y1) / 2 - cy, (x0 + x1) / 2 - cx)
      const turn = (angle + Math.PI) / (Math.PI * 2)
      bins[Math.floor(turn * 120) % 120] += length
    }
  }
  const total = bins.reduce((sum, value) => sum + value, 0)
  if (total === 0) return 0
  let best = 0
  for (const fold of [4, 5, 6, 8]) {
    const shift = 120 / fold
    let dot = 0
    let left = 0
    let right = 0
    for (let index = 0; index < bins.length; index += 1) {
      const other = bins[(index + shift) % 120]!
      dot += bins[index]! * other
      left += bins[index]! ** 2
      right += other ** 2
    }
    if (left > 0 && right > 0) best = Math.max(best, dot / Math.sqrt(left * right))
  }
  return best
}

function angleHist(strokes: V2Stroke[]) {
  const bins = new Float64Array(8)
  for (const entry of strokes) {
    for (let index = 1; index < entry.points.length; index += 1) {
      const dx = entry.points[index]![0] - entry.points[index - 1]![0]
      const dy = entry.points[index]![1] - entry.points[index - 1]![1]
      const length = Math.hypot(dx, dy)
      if (length < 1) continue
      const angle = Math.atan2(dy, dx)
      const folded = angle < 0 ? angle + Math.PI : angle
      bins[Math.min(7, Math.floor((folded / Math.PI) * 8))] += length
    }
  }
  return bins
}

function cosine(left: Float64Array, right: Float64Array) {
  let dot = 0
  let a = 0
  let b = 0
  for (let index = 0; index < left.length; index += 1) {
    dot += left[index]! * right[index]!
    a += left[index]! ** 2
    b += right[index]! ** 2
  }
  if (a === 0 || b === 0) return 0
  return dot / Math.sqrt(a * b)
}

function centroid(strokes: V2Stroke[]) {
  let x = 0
  let y = 0
  let count = 0
  for (const entry of strokes) {
    for (const point of entry.points) {
      x += point[0]
      y += point[1]
      count += 1
    }
  }
  return count === 0 ? [512, 512] : [x / count, y / count]
}

function structureScore(left: V2Stroke[], right: V2Stroke[]) {
  const count = 1 - Math.min(1, Math.abs(left.length - right.length) / 8)
  const angle = cosine(angleHist(left), angleHist(right))
  const [lx, ly] = centroid(left)
  const [rx, ry] = centroid(right)
  const place = 1 - Math.min(1, Math.hypot(lx - rx, ly - ry) / 420)
  return count * 0.25 + angle * 0.5 + place * 0.25
}

function motifScore(left: V2Stroke[], right: V2Stroke[]) {
  const cells = 32
  const a = cachedOccupancy(left, cells)
  const b = cachedOccupancy(right, cells)
  const start = Math.floor(cells * 0.3)
  const end = Math.ceil(cells * 0.7)
  let inter = 0
  let union = 0
  for (let y = start; y < end; y += 1) {
    for (let x = start; x < end; x += 1) {
      const onA = a[y * cells + x] === 1
      const onB = b[y * cells + x] === 1
      if (onA && onB) inter += 1
      if (onA || onB) union += 1
    }
  }
  return union === 0 ? 0 : inter / union
}

export function compareDesigns(left: V2Design, right: V2Design): SimilarityReport {
  const exact = left.metrics.hash === right.metrics.hash
  const silhouette = similarityAt(left.strokes, right.strokes, 16)
  const structure = structureScore(left.strokes, right.strokes)
  const shape = shapeSimilarity(left.strokes, right.strokes, 12)
  const at64 = silhouette > 0.42 || structure > 0.62 || shape > 0.5 ? similarityAt(left.strokes, right.strokes, 64) : 0
  const motif = at64 > 0.45 || shape > 0.62 ? motifScore(left.strokes, right.strokes) : 0
  const at128 = at64 > 0.55 ? similarityAt(left.strokes, right.strokes, 128) : 0
  const radial = Math.min(radialSymmetry(left.strokes), radialSymmetry(right.strokes))
  const sameFamilyRepeat = left.family === right.family && shape >= 0.72 && structure >= 0.55
  const alignedRepeat = shape >= 0.8 && structure >= 0.72
  const strong = exact || sameFamilyRepeat || alignedRepeat || (at64 >= 0.7 && structure >= 0.72 && silhouette >= 0.58) || (motif >= 0.8 && at64 >= 0.62 && left.family === right.family && silhouette >= 0.5)
  const familyTheme = !strong && left.family === right.family && structure >= 0.62
  const reason = exact
    ? `exact occupancy hash with ${right.code}`
    : strong
      ? `strong structural repeat of ${right.code}: shape ${shape.toFixed(2)}, silhouette ${silhouette.toFixed(2)}, structure ${structure.toFixed(2)}, motif ${motif.toFixed(2)}, 64px ${at64.toFixed(2)}, 128px ${at128.toFixed(2)}`
      : familyTheme
        ? `same ${left.family} family as ${right.code}, composition differs`
        : `distinct from ${right.code}`
  return { exact, strong, familyTheme, silhouette, structure, motif, occupancy: at64, radial, at128, at64, reason, conflictCode: right.code }
}

export function tooSimilar(left: V2Stroke[], right: V2Stroke[]) {
  const a = designShell('left', left)
  const b = designShell('right', right)
  return compareDesigns(a, b).strong
}

function designShell(code: string, strokes: V2Stroke[]): V2Design {
  return { code, family: 'organic', attempt: 0, strokes, svg: '', metrics: metricsFor(strokes) }
}

export function legibility(strokes: V2Stroke[]) {
  const grid = occupancy(strokes, 128)
  let filled = 0
  let minX = 128
  let minY = 128
  let maxX = 0
  let maxY = 0
  for (let index = 0; index < grid.length; index += 1) {
    if (!grid[index]) continue
    filled += 1
    minX = Math.min(minX, index % 128)
    minY = Math.min(minY, Math.floor(index / 128))
    maxX = Math.max(maxX, index % 128)
    maxY = Math.max(maxY, Math.floor(index / 128))
  }
  const fill = filled / grid.length
  const spanX = filled === 0 ? 0 : (maxX - minX) / 128
  const spanY = filled === 0 ? 0 : (maxY - minY) / 128
  const span = Math.max(spanX, spanY)
  const widths = strokes.map((entry) => entry.width)
  const clipped = strokes.some((entry) => entry.points.some(([x, y]) => x < 48 || y < 48 || x > 976 || y > 976))
  const widthOk = widths.every((width) => width >= STROKE_MIN && width <= STROKE_MAX)
  const readable = fill >= 0.003 && fill <= 0.22 && span >= 0.5 && Math.min(spanX, spanY) >= 0.08 && !clipped && widthOk && strokes.length > 0
  return { readable, fill, span, clipped }
}

export function preferredFamily(identity: V2Identity, attempt: number): V2Family {
  const text = `${identity.name} ${identity.category} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
  const hinted = HINTS.find(([pattern]) => pattern.test(text))?.[1]
  const base = hinted ?? V2_FAMILIES[hashText(identity.publicCode) % V2_FAMILIES.length]!
  const start = V2_FAMILIES.indexOf(base)
  return V2_FAMILIES[(start + attempt) % V2_FAMILIES.length]!
}

export function designFor(identity: V2Identity, attempt = 0, family = preferredFamily(identity, Math.floor(attempt / 3))): V2Design {
  const text = `${identity.name} ${identity.category} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
  const seed = hashText(`${identity.publicCode}|${identity.name}|${identity.category}|${family}`)
  const strokes = fitComposition(build(family, seed, profileFor(identity), attempt, text), seed, family)
  return { code: identity.publicCode, family, attempt, strokes, svg: renderV2Svg(strokes), metrics: metricsFor(strokes) }
}

export function certifyCollection(identities: V2Identity[], familyFor?: (identity: V2Identity, attempt: number) => V2Family): V2Candidate[] {
  const kept: V2Design[] = []
  const seen = new Map<string, number>()
  return identities.map((identity) => {
    const openingFamily = familyFor?.(identity, 0) ?? preferredFamily(identity, 0)
    const slot = seen.get(openingFamily) ?? 0
    seen.set(openingFamily, slot + 1)
    let design = designFor(identity, slot, familyFor?.(identity, 0))
    let conflict: SimilarityReport | null = null
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
      const drawAttempt = slot + attempt
      design = designFor(identity, drawAttempt, familyFor?.(identity, attempt) ?? preferredFamily(identity, Math.floor(drawAttempt / 3)))
      conflict = null
      for (const other of kept) {
        const report = compareDesigns(design, other)
        if (report.strong) {
          conflict = report
          break
        }
      }
      if (!conflict) break
    }
    const distinct = conflict === null
    if (distinct) kept.push(design)
    const read = legibility(design.strokes)
    const invalid = !design.svg.includes('viewBox="0 0 1024 1024"') || !design.svg.includes('<path') || design.svg.includes('fill="#')
    return {
      code: design.code,
      name: identity.name,
      domain: identity.domain,
      family: design.family,
      attempt: design.attempt,
      svg: design.svg,
      distinct,
      conflict: conflict?.conflictCode ?? null,
      similarityReason: conflict?.reason ?? null,
      legible: read.readable,
      blank: read.fill < 0.004,
      clipped: read.clipped,
      dense: read.fill > 0.2,
      invalid,
    }
  })
}

export function selectPilot(identities: V2Identity[]) {
  const domains = ['physical', 'emotional', 'mental', 'causal']
  const used = new Set<string>()
  return V2_FAMILIES.flatMap((family, familyIndex) => domains.map((domain, domainIndex) => {
    const pool = identities.filter((identity) => identity.domain === domain && !used.has(identity.publicCode))
    const ranked = [...pool].sort((left, right) => domainIndex % 2 === 0 ? left.name.length - right.name.length || left.publicCode.localeCompare(right.publicCode) : right.description.length - left.description.length || left.publicCode.localeCompare(right.publicCode))
    const identity = ranked[familyIndex % Math.max(1, ranked.length)] ?? pool[0]
    if (!identity) throw new Error(`No ${domain} concept is left for the ${family} pilot.`)
    used.add(identity.publicCode)
    return { identity, family }
  }))
}

export function contactSheet(candidates: V2Candidate[]) {
  const domains = ['physical', 'emotional', 'mental', 'causal']
  const sections = domains.map((domain) => {
    const cards = candidates
      .filter((entry) => entry.domain === domain)
      .map((entry) => `<figure><img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(entry.svg)}"/><figcaption>${entry.name}<br>${entry.code}</figcaption></figure>`)
      .join('')
    return `<section><h2>${domain}</h2><div class="grid">${cards}</div></section>`
  })
  return `<!doctype html><meta charset="utf-8"><title>Foundry V2 contact sheet</title><style>body{margin:24px;background:#070b10;color:#fff;font:12px sans-serif}h2{text-transform:capitalize}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:12px}img{width:100%;background:#111;border-radius:8px}figcaption{margin-top:6px;line-height:1.35;color:#d5deea}</style>${sections.join('')}`
}

export function strokesFromSvg(svg: string): V2Stroke[] {
  return [...svg.matchAll(/d="([^"]+)"[^>]*stroke-width="([^"]+)"/g)].map((match) => {
    const points = [...match[1]!.matchAll(/[ML](-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g)].map((point) => [Number(point[1]), Number(point[2])] as [number, number])
    return { points, width: Number(match[2]) }
  })
}
