import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { V2Identity } from './foundryV2.js'
import { strokeCertificate } from './foundryV4.js'

type Pt = [number, number]
type Stroke = Pt[]
type Grid = Uint8Array

export const BLOCKS = ['spine', 'spiral', 'lobe', 'facet', 'crescent', 'limb', 'meander', 'braid', 'burst', 'basin', 'loop', 'script', 'cluster', 'window'] as const
export const RELATIONS = ['beside', 'stacked', 'woven', 'enclosed', 'sprout', 'pierced', 'anchored', 'bracketed'] as const
export type Block = (typeof BLOCKS)[number]
export type Relation = (typeof RELATIONS)[number]

const GRID = 32
const VISUAL_IOU = 0.42
const STRUCTURAL_COSINE = 0.97
const HASH_BITS = 64
const HASH_HAMMING = 14
const PERCEPTUAL_SSIM = 0.78
const PRIMARY_CAP = 28
const RELATION_CAP: Record<Relation, number> = {
  beside: 70,
  stacked: 70,
  sprout: 60,
  enclosed: 55,
  anchored: 55,
  woven: 22,
  pierced: 22,
  bracketed: 22,
}

export interface VisualPlan {
  code: string
  name: string
  domain: string
  motif: string
  silhouette: string
  dominant: Block
  supporting: Block
  relation: Relation
  turn: 0 | 1
  accent: Block | null
  accentPlace: 0 | 1 | 2 | 3
  symmetry: 'asymmetric' | 'bilateral'
  direction: string
  negativeSpace: string
  distinctions: string[]
  signature: string
}

export interface Fingerprint {
  grid: Grid
  poses: Grid[]
  hashes: bigint[]
  structure: number[]
  label: string
  exact: string
  signature: string
}

export interface GateFailure {
  layer: 'exact' | 'visual' | 'structural' | 'perceptual' | 'composition'
  against: string
  detail: string
}

export interface DiversityDesign {
  code: string
  name: string
  domain: string
  plan: VisualPlan
  svg: string
  fingerprint: Fingerprint
  explanation: string
  nearest: Array<{ code: string; distance: number }>
  candidatesTried: number
  alternates: Array<{ signature: string; svg: string; distance: number }>
}

export interface DiversityResult {
  designs: DiversityDesign[]
  unresolved: Array<{ code: string; name: string; reason: string }>
  rejected: Array<{ code: string; against: string; layer: string; detail: string; svg?: string }>
  comparisons: number
  conflicts: Array<{ left: string; right: string; layer: string; detail: string }>
  failureCounts: Record<string, number>
}

const HINTS: Array<[RegExp, Block[]]> = [
  [/heart|pulse|blood|circulat|vessel/, ['braid', 'loop', 'spine']],
  [/breath|lung|air|rib/, ['lobe', 'crescent', 'basin']],
  [/bone|joint|limb|posture|spine|neck/, ['limb', 'spine', 'facet']],
  [/peace|calm|still|rest|sleep/, ['basin', 'meander', 'crescent']],
  [/joy|happi|radian|light|courage|brav/, ['burst', 'script', 'spiral']],
  [/clarity|vision|focus|mind|notice|thought/, ['window', 'facet', 'crescent']],
  [/prosper|income|wealth|stabil|home|order/, ['window', 'facet', 'limb']],
  [/water|flow|river|tide|grief|tear/, ['script', 'basin', 'meander']],
  [/fire|heat|anger|will|shame/, ['burst', 'spiral', 'script']],
  [/star|sky|dream|hope/, ['cluster', 'crescent', 'spiral']],
  [/path|choice|search|memory|learn/, ['meander', 'loop', 'window']],
  [/grow|seed|root|vital|life/, ['spine', 'cluster', 'lobe']],
  [/voice|word|name|song/, ['script', 'braid', 'crescent']],
]

function mix(seed: number) {
  let state = seed >>> 0 || 1
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}

function hash(value: string) {
  let h = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    h ^= value.charCodeAt(index)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function sampleCubic(p0: Pt, p1: Pt, p2: Pt, p3: Pt, steps = 10): Stroke {
  const points: Stroke = []
  for (let step = 0; step <= steps; step += 1) {
    const t = step / steps
    const u = 1 - t
    points.push([
      u ** 3 * p0[0] + 3 * u ** 2 * t * p1[0] + 3 * u * t ** 2 * p2[0] + t ** 3 * p3[0],
      u ** 3 * p0[1] + 3 * u ** 2 * t * p1[1] + 3 * u * t ** 2 * p2[1] + t ** 3 * p3[1],
    ])
  }
  return points
}

function line(x1: number, y1: number, x2: number, y2: number, steps = 1): Stroke {
  const points: Stroke = []
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    points.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t])
  }
  return points
}

function arc(cx: number, cy: number, rx: number, ry: number, start: number, end: number, steps = 12): Stroke {
  const points: Stroke = []
  for (let index = 0; index <= steps; index += 1) {
    const angle = start + ((end - start) * index) / steps
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry])
  }
  return points
}

function pathData(stroke: Stroke) {
  return stroke.map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' ')
}

const DRAW: Record<Block, (seed: number) => { strokes: Stroke[]; curved: boolean }> = {
  spine: (seed) => {
    const rand = mix(seed)
    const spine = sampleCubic([18, 78], [28, 48], [62, 42], [74, 16], 14)
    const barbs = [0.25, 0.45, 0.65, 0.82].map((t, index) => {
      const point = spine[Math.round(t * (spine.length - 1))]!
      const side = index % 2 === 0 ? -1 : 1
      const reach = 12 + rand() * 6
      return line(point[0], point[1], point[0] + side * reach, point[1] - 8, 1)
    })
    return { strokes: [spine, ...barbs], curved: true }
  },
  spiral: (seed) => {
    const rand = mix(seed)
    const points: Stroke = []
    const turns = 2.15
    for (let index = 0; index <= 28; index += 1) {
      const t = index / 28
      const radius = 6 + t * 34
      const angle = t * turns * Math.PI * 2 + rand() * 0.2
      points.push([50 + Math.cos(angle) * radius, 58 + Math.sin(angle) * radius * 0.86])
    }
    return { strokes: [points, line(points[0]![0], points[0]![1], points[0]![0] - 8, points[0]![1] + 10, 1)], curved: true }
  },
  lobe: (seed) => {
    const rand = mix(seed)
    const center: Pt = [48, 50]
    const controls: Pt[] = []
    for (let index = 0; index < 5; index += 1) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / 5
      const radius = 22 + rand() * 14
      controls.push([center[0] + Math.cos(angle) * radius, center[1] + Math.sin(angle) * radius * 0.8])
    }
    const strokes: Stroke[] = []
    for (let index = 0; index < controls.length; index += 1) {
      const current = controls[index]!
      const next = controls[(index + 1) % controls.length]!
      strokes.push(sampleCubic(current, [center[0] + (current[0] - center[0]) * 0.4, center[1] - 10], [next[0], current[1]], next, 8))
    }
    return { strokes, curved: true }
  },
  facet: (seed) => {
    const rand = mix(seed)
    const points: Stroke = []
    const count = 6
    for (let index = 0; index < count; index += 1) {
      const angle = -Math.PI / 2 + (Math.PI * 2 * index) / count + rand() * 0.15
      const radius = 24 + (index % 2) * 12 + rand() * 4
      points.push([50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius * 0.78])
    }
    points.push(points[0]!)
    const seam = line(points[1]![0], points[1]![1], points[4]![0], points[4]![1], 1)
    return { strokes: [points, seam], curved: false }
  },
  crescent: (seed) => {
    const rand = mix(seed)
    const outer = arc(46, 52, 34, 26 + rand() * 4, 0.6, 5.4, 16)
    const inner = arc(52, 50, 18, 12, 0.8, 4.6, 12)
    return { strokes: [outer, inner, line(outer[0]![0], outer[0]![1], inner[0]![0], inner[0]![1], 1)], curved: true }
  },
  limb: (seed) => {
    const rand = mix(seed)
    const upper = sampleCubic([24, 70], [32, 48], [40, 36], [48, 24], 8)
    const lower = sampleCubic([48, 24], [62, 30], [74, 28], [84, 18 + rand() * 8], 8)
    const cap = arc(48, 24, 8, 6, 0.2, 4.2, 8)
    return { strokes: [upper, lower, cap], curved: true }
  },
  meander: (seed) => {
    const rand = mix(seed)
    const points: Stroke = [[16, 28]]
    let x = 16
    let y = 28
    let horizontal = true
    for (let index = 0; index < 7; index += 1) {
      const span = 14 + rand() * 6
      if (horizontal) x = Math.max(16, Math.min(86, x + (index % 3 === 2 ? -span : span)))
      else y = Math.max(18, Math.min(84, y + span))
      if (index !== 3) points.push([x, y])
      horizontal = !horizontal
    }
    return { strokes: [points, line(70, 18, 86, 18, 1), line(18, 78, 18, 88, 1)], curved: false }
  },
  braid: () => {
    const left: Stroke = []
    const right: Stroke = []
    for (let index = 0; index <= 16; index += 1) {
      const t = index / 16
      const y = 16 + t * 68
      const wave = Math.sin(t * Math.PI * 3) * 16
      left.push([40 + wave, y])
      right.push([60 - wave, y])
    }
    return { strokes: [left, right, line(40, 16, 60, 16, 1)], curved: true }
  },
  burst: (seed) => {
    const rand = mix(seed)
    const origin: Pt = [28, 70]
    const rays = [0, 1, 2, 3, 4].map((index) => {
      const angle = -2.4 + index * 0.42 + rand() * 0.05
      const length = 22 + index * 6
      return line(origin[0], origin[1], origin[0] + Math.cos(angle) * length, origin[1] + Math.sin(angle) * length, 1)
    })
    return { strokes: [...rays, arc(62, 36, 16, 10, 0.4, 3.4, 8)], curved: true }
  },
  basin: (seed) => {
    const rand = mix(seed)
    const bowl = arc(50, 58, 32, 18, 0.15, Math.PI - 0.15, 14)
    const lip = line(bowl[0]![0], bowl[0]![1] - 8, bowl[bowl.length - 1]![0], bowl[bowl.length - 1]![1] - 6, 1)
    const fall = sampleCubic([58, 40], [64, 28], [60, 20], [74, 14 + rand() * 4], 8)
    return { strokes: [bowl, lip, fall], curved: true }
  },
  loop: () => {
    const ring = arc(46, 48, 22, 16, 0.4, 5.6, 16)
    const tail = sampleCubic(ring[ring.length - 1]!, [70, 62], [78, 40], [84, 22], 8)
    const cross = line(30, 40, 62, 58, 1)
    return { strokes: [ring, tail, cross], curved: true }
  },
  script: (seed) => {
    const rand = mix(seed)
    const stroke = sampleCubic([18, 62], [34, 18], [58, 78], [82, 28 + rand() * 6], 16)
    const hook = sampleCubic([82, 30], [90, 18], [78, 16], [70, 24], 6)
    return { strokes: [stroke, hook], curved: true }
  },
  cluster: (seed) => {
    const rand = mix(seed)
    const centers: Pt[] = [
      [34, 40],
      [58, 34],
      [68, 58],
      [40, 64],
    ]
    const walls = centers.map((center) => arc(center[0], center[1], 10 + rand() * 3, 7 + rand() * 2, rand(), rand() + 4.4, 8))
    const seams = [0, 1, 2].map((index) => line(centers[index]![0], centers[index]![1], centers[index + 1]![0], centers[index + 1]![1], 1))
    return { strokes: [...walls, ...seams], curved: true }
  },
  window: () => {
    const frame: Stroke = [[22, 24], [78, 20], [82, 76], [26, 80], [22, 40]]
    const fold = line(78, 20, 64, 34, 1)
    const brace = line(36, 70, 70, 32, 1)
    const sill = line(26, 80, 74, 84, 1)
    return { strokes: [frame, fold, brace, sill], curved: false }
  },
}

function strokeBox(strokes: Stroke[]) {
  return strokes.flat()
}

function shift(strokes: Stroke[], dx: number, dy: number, scale: number) {
  return strokes.map((stroke) => stroke.map(([x, y]) => [x * scale + dx, y * scale + dy] as Pt))
}

function arrange(primary: Stroke[], secondary: Stroke[], relation: Relation) {
  if (relation === 'beside') return [...shift(primary, 0, 0, 1), ...shift(secondary, 130, 8, 0.92)]
  if (relation === 'stacked') return [...shift(primary, 0, 120, 1), ...shift(secondary, 12, 0, 0.88)]
  if (relation === 'woven') return [...shift(primary, 0, 0, 1), ...shift(secondary, 36, 28, 0.86)]
  if (relation === 'enclosed') return [...shift(primary, 0, 0, 1.15), ...shift(secondary, 48, 46, 0.42)]
  if (relation === 'sprout') return [...shift(primary, 0, 70, 1), ...shift(secondary, 78, 0, 0.62)]
  if (relation === 'pierced') return [...shift(primary, 16, 10, 1), ...shift(secondary, 0, 48, 1.05)]
  if (relation === 'anchored') return [...shift(primary, 24, 0, 0.9), ...shift(secondary, 0, 130, 1)]
  return [...shift(secondary, 0, 0, 1.2), ...shift(primary, 42, 40, 0.5)]
}

function placeAccent(strokes: Stroke[], place: 0 | 1 | 2 | 3) {
  if (place === 0) return shift(strokes, -120, 16, 0.58)
  if (place === 1) return shift(strokes, 220, 8, 0.52)
  if (place === 2) return shift(strokes, 18, -130, 0.5)
  return shift(strokes, 150, 220, 0.48)
}

function fit(strokes: Stroke[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of strokeBox(strokes)) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const scale = Math.min(700 / Math.max(1, maxX - minX), 700 / Math.max(1, maxY - minY))
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  return strokes.map((stroke) => stroke.map(([x, y]) => [512 + (x - centerX) * scale, 512 + (y - centerY) * scale] as Pt))
}

export function compose(plan: VisualPlan, seed: number) {
  const primary = DRAW[plan.dominant](seed)
  const secondary = DRAW[plan.supporting](seed ^ 0x9e3779b9)
  const pair = arrange(primary.strokes, rotateAroundCenter(secondary.strokes, plan.turn), plan.relation)
  const accent = plan.accent ? placeAccent(DRAW[plan.accent](seed ^ 0x85ebca6b).strokes, plan.accentPlace) : []
  const strokes = fit([...pair, ...accent])
  const paths = strokes.map((stroke) => pathData(stroke))
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
    '<g fill="none" stroke="#f4f7fb" stroke-linecap="round" stroke-linejoin="round" stroke-width="8">',
    ...paths.map((path) => `<path d="${path}"/>`),
    '</g></svg>',
  ].join('')
  return { strokes, svg }
}

function poseOf(grid: Grid, kind: number) {
  const next = new Uint8Array(GRID * GRID)
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      let nx = kind >= 4 ? GRID - 1 - x : x
      let ny = y
      for (let turn = 0; turn < kind % 4; turn += 1) {
        const swap = nx
        nx = ny
        ny = GRID - 1 - swap
      }
      next[ny * GRID + nx] = grid[y * GRID + x]!
    }
  }
  return next
}

export function rasterNormalized(strokes: Stroke[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const [x, y] of strokeBox(strokes)) {
    minX = Math.min(minX, x)
    minY = Math.min(minY, y)
    maxX = Math.max(maxX, x)
    maxY = Math.max(maxY, y)
  }
  const width = Math.max(1, maxX - minX)
  const height = Math.max(1, maxY - minY)
  const grid = new Uint8Array(GRID * GRID)
  const plot = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps
      const x = Math.max(1, Math.min(GRID - 2, Math.round(1 + ((x0 + (x1 - x0) * t - minX) / width) * (GRID - 3))))
      const y = Math.max(1, Math.min(GRID - 2, Math.round(1 + ((y0 + (y1 - y0) * t - minY) / height) * (GRID - 3))))
      grid[y * GRID + x] = 1
    }
  }
  for (const stroke of strokes) {
    for (let index = 1; index < stroke.length; index += 1) plot(stroke[index - 1]![0], stroke[index - 1]![1], stroke[index]![0], stroke[index]![1])
  }
  return grid
}

function dHash(grid: Grid) {
  const width = 9
  const height = 8
  const values: number[] = []
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const sx = Math.min(GRID - 1, Math.round((x / (width - 1)) * (GRID - 1)))
      const sy = Math.min(GRID - 1, Math.round((y / (height - 1)) * (GRID - 1)))
      values.push(grid[sy * GRID + sx] ?? 0)
    }
  }
  let bits = 0n
  let bit = 0
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width - 1; x += 1) {
      if ((values[y * width + x] ?? 0) < (values[y * width + x + 1] ?? 0)) bits |= 1n << BigInt(bit)
      bit += 1
    }
  }
  return bits
}

function overlap(left: Grid, right: Grid) {
  let intersection = 0
  let union = 0
  for (let index = 0; index < left.length; index += 1) {
    const a = left[index] === 1
    const b = right[index] === 1
    if (a || b) union += 1
    if (a && b) intersection += 1
  }
  return union === 0 ? 0 : intersection / union
}

function ssim(left: Grid, right: Grid) {
  const n = left.length
  let muA = 0
  let muB = 0
  for (let index = 0; index < n; index += 1) {
    muA += left[index] ?? 0
    muB += right[index] ?? 0
  }
  muA /= n
  muB /= n
  let varA = 0
  let varB = 0
  let cov = 0
  for (let index = 0; index < n; index += 1) {
    const da = (left[index] ?? 0) - muA
    const db = (right[index] ?? 0) - muB
    varA += da * da
    varB += db * db
    cov += da * db
  }
  varA /= n
  varB /= n
  cov /= n
  const c1 = 0.01 ** 2
  const c2 = 0.03 ** 2
  return ((2 * muA * muB + c1) * (2 * cov + c2)) / ((muA ** 2 + muB ** 2 + c1) * (varA + varB + c2))
}

function hamming(left: bigint, right: bigint) {
  let value = left ^ right
  let count = 0
  while (value > 0n) {
    count += Number(value & 1n)
    value >>= 1n
  }
  return count
}

function structureOf(strokes: Stroke[], grid: Grid) {
  const bins = Array.from({ length: 8 }, () => 0)
  let segments = 0
  let turn = 0
  let closed = 0
  for (const stroke of strokes) {
    if (stroke.length > 2 && Math.hypot(stroke[0]![0] - stroke[stroke.length - 1]![0], stroke[0]![1] - stroke[stroke.length - 1]![1]) < 28) closed += 1
    for (let index = 1; index < stroke.length; index += 1) {
      const dx = stroke[index]![0] - stroke[index - 1]![0]
      const dy = stroke[index]![1] - stroke[index - 1]![1]
      const length = Math.hypot(dx, dy)
      if (length < 4) continue
      let angle = Math.atan2(dy, dx)
      if (angle < 0) angle += Math.PI
      bins[Math.min(7, Math.floor((angle / Math.PI) * 8))]! += 1
      segments += 1
      if (index > 1) {
        const px = stroke[index - 1]![0] - stroke[index - 2]![0]
        const py = stroke[index - 1]![1] - stroke[index - 2]![1]
        turn += Math.abs(Math.atan2(dx * py - dy * px, dx * px + dy * py))
      }
    }
  }
  const sum = bins.reduce((total, value) => total + value, 0) || 1
  const horizontal = ((bins[0] ?? 0) + (bins[7] ?? 0)) / sum
  const vertical = ((bins[3] ?? 0) + (bins[4] ?? 0)) / sum
  let filled = 0
  for (const cell of grid) if (cell) filled += 1
  return [...bins.map((value) => value / sum), horizontal, vertical, closed / Math.max(1, strokes.length), filled / grid.length, turn / Math.max(1, segments)]
}

function labelOf(structure: number[]) {
  const horizontal = structure[8] ?? 0
  const vertical = structure[9] ?? 0
  const closed = structure[10] ?? 0
  const ortho = horizontal + vertical
  if (horizontal > 0.58) return 'horizontal-bands'
  if (vertical > 0.58) return 'columns'
  if (ortho > 0.78) return 'orthogonal'
  if (closed > 0.55) return 'closed-mass'
  return 'mixed'
}

function exactOf(grid: Grid) {
  const cells: number[] = []
  for (let index = 0; index < grid.length; index += 1) if (grid[index]) cells.push(index)
  return cells.join('.')
}

export function fingerprintOf(strokes: Stroke[], signature: string): Fingerprint {
  const grid = rasterNormalized(strokes)
  const poses = [grid, ...Array.from({ length: 7 }, (_, index) => poseOf(grid, index + 1))]
  const structure = structureOf(strokes, grid)
  const canonical = poses.map((pose) => exactOf(pose)).sort()[0] ?? ''
  return {
    grid,
    poses,
    hashes: poses.map((pose) => dHash(pose)),
    structure,
    label: labelOf(structure),
    exact: canonical,
    signature,
  }
}

function cosine(left: number[], right: number[]) {
  let dot = 0
  let leftNorm = 0
  let rightNorm = 0
  const length = Math.min(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    dot += (left[index] ?? 0) * (right[index] ?? 0)
    leftNorm += (left[index] ?? 0) ** 2
    rightNorm += (right[index] ?? 0) ** 2
  }
  const denom = Math.sqrt(leftNorm) * Math.sqrt(rightNorm)
  return denom === 0 ? 0 : dot / denom
}

export interface Comparison {
  pass: boolean
  layer: GateFailure['layer'] | null
  detail: string
  iou: number
  hamming: number
  ssim: number
  cosine: number
  distance: number
}

export function compareFingerprints(left: Fingerprint, right: Fingerprint): Comparison {
  if (left.exact !== '' && left.exact === right.exact) {
    return { pass: false, layer: 'exact', detail: 'Pose-normalized geometry matches.', iou: 1, hamming: 0, ssim: 1, cosine: 1, distance: 0 }
  }
  let iou = 0
  for (const pose of right.poses) {
    iou = Math.max(iou, overlap(left.grid, pose))
    if (iou >= VISUAL_IOU) break
  }
  const structural = cosine(left.structure, right.structure)
  const sameConstruction = left.signature !== '' && left.signature === right.signature
  const sameFamily = left.label === right.label && left.label !== 'mixed'
  const unlabeled = left.signature === '' || right.signature === ''
  if (iou >= VISUAL_IOU) {
    return { pass: false, layer: 'visual', detail: `Silhouette overlap ${iou.toFixed(2)} remains after rotation, mirror, and scale normalization.`, iou, hamming: HASH_BITS, ssim: 0, cosine: structural, distance: 0 }
  }
  if (sameConstruction || (unlabeled && structural >= STRUCTURAL_COSINE) || (!unlabeled && structural >= 0.995 && iou >= 0.34)) {
    return { pass: false, layer: 'structural', detail: sameConstruction ? 'The same composition signature was repeated.' : `Construction cosine ${structural.toFixed(2)} matches a repeated structure.`, iou, hamming: HASH_BITS, ssim: 0, cosine: structural, distance: 0 }
  }
  let perceptual = -1
  for (const pose of right.poses) perceptual = Math.max(perceptual, ssim(left.grid, pose))
  let bits = HASH_BITS
  for (const hashA of left.hashes) for (const hashB of right.hashes) bits = Math.min(bits, hamming(hashA, hashB))
  let layer: Comparison['layer'] = null
  let detail = ''
  if (perceptual >= PERCEPTUAL_SSIM && bits <= HASH_HAMMING) {
    layer = 'perceptual'
    detail = `Player-frame hash distance ${bits} agrees with structural similarity ${perceptual.toFixed(2)}.`
  } else if (sameFamily && iou >= 0.3) {
    layer = 'composition'
    detail = `Repeated ${left.label} composition with overlap ${iou.toFixed(2)}.`
  }
  const distance = (1 - iou) * 0.6 + (1 - Math.max(0, perceptual)) * 0.25 + (1 - Math.max(0, structural)) * 0.15
  return { pass: layer === null, layer, detail, iou, hamming: bits, ssim: perceptual, cosine: structural, distance }
}

function readable(strokes: Stroke[], maxStrokes = 22) {
  if (strokes.length < 4 || strokes.length > maxStrokes) return false
  const grid = rasterNormalized(strokes)
  let filled = 0
  for (const cell of grid) if (cell) filled += 1
  const fill = filled / grid.length
  return fill >= 0.05 && fill <= 0.34
}

function rotateAroundCenter(strokes: Stroke[], quarterTurns: number) {
  if (quarterTurns === 0) return strokes
  let count = 0
  let cx = 0
  let cy = 0
  for (const stroke of strokes) {
    for (const [x, y] of stroke) {
      cx += x
      cy += y
      count += 1
    }
  }
  cx /= Math.max(1, count)
  cy /= Math.max(1, count)
  const angle = quarterTurns * Math.PI / 2
  const cosine = Math.cos(angle)
  const sine = Math.sin(angle)
  return strokes.map((stroke) => stroke.map(([x, y]) => {
    const dx = x - cx
    const dy = y - cy
    return [cx + dx * cosine - dy * sine, cy + dx * sine + dy * cosine] as Pt
  }))
}

function signatures() {
  const plans: Array<Pick<VisualPlan, 'dominant' | 'supporting' | 'relation' | 'turn' | 'signature'>> = []
  for (const dominant of BLOCKS) {
    for (const supporting of BLOCKS) {
      if (supporting === dominant) continue
      for (const relation of RELATIONS) {
        for (const turn of [0, 1] as const) {
          plans.push({ dominant, supporting, relation, turn, signature: `${dominant}|${relation}|${supporting}|t${turn}` })
        }
      }
    }
  }
  return plans
}

function prefer(identity: V2Identity) {
  const text = `${identity.name} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
  const blocks: Block[] = []
  for (const [pattern, hinted] of HINTS) if (pattern.test(text)) blocks.push(...hinted)
  return blocks
}

function symmetryFor(identity: V2Identity): VisualPlan['symmetry'] {
  const text = `${identity.name} ${identity.keywords.join(' ')}`.toLowerCase()
  return /peace|balance|still|order|harmon/.test(text) ? 'bilateral' : 'asymmetric'
}

function directionFor(relation: Relation) {
  if (relation === 'stacked' || relation === 'sprout') return 'vertical sequence'
  if (relation === 'beside' || relation === 'anchored') return 'horizontal weight'
  if (relation === 'pierced' || relation === 'woven') return 'crossing'
  if (relation === 'enclosed' || relation === 'bracketed') return 'inward'
  return 'open'
}

function negativeSpace(relation: Relation) {
  if (relation === 'beside') return 'A clear vertical interval separates the two masses.'
  if (relation === 'enclosed') return 'The inner figure leaves a margin inside the outer structure.'
  if (relation === 'stacked') return 'The gap between the upper and lower figures is part of the silhouette.'
  if (relation === 'bracketed') return 'The corners hold the frame while the center stays open.'
  return 'Crossings leave irregular openings rather than a filled emblem.'
}

function planFrom(identity: V2Identity, choice: Pick<VisualPlan, 'dominant' | 'supporting' | 'relation' | 'turn' | 'signature'>): VisualPlan {
  return {
    code: identity.publicCode,
    name: identity.name,
    domain: identity.domain,
    motif: `${choice.dominant} ${choice.relation} ${choice.supporting}`,
    silhouette: `${choice.relation} pairing`,
    dominant: choice.dominant,
    supporting: choice.supporting,
    relation: choice.relation,
    turn: choice.turn,
    accent: null,
    accentPlace: 0,
    symmetry: symmetryFor(identity),
    direction: directionFor(choice.relation),
    negativeSpace: negativeSpace(choice.relation),
    distinctions: [choice.dominant, choice.supporting, choice.relation, `t${choice.turn}`, symmetryFor(identity)],
    signature: choice.signature,
  }
}

function withAccent(plan: VisualPlan, accent: Block, place: 0 | 1 | 2 | 3): VisualPlan {
  return {
    ...plan,
    accent,
    accentPlace: place,
    motif: `${plan.dominant} ${plan.relation} ${plan.supporting} with an independent ${accent}`,
    silhouette: `paired forms plus a separate ${accent}`,
    negativeSpace: `${plan.negativeSpace} A separate ${accent} occupies an open region.`,
    distinctions: [...plan.distinctions, accent, `place-${place}`],
    signature: `${plan.signature}|${accent}@${place}`,
  }
}

function explain(identity: V2Identity, plan: VisualPlan) {
  const topic = identity.keywords.slice(0, 3).join(', ') || identity.domain
  const accent = plan.accent ? ` An independent ${plan.accent} stands apart from that pair.` : ''
  return `${identity.name} is composed as a ${plan.dominant} ${plan.relation} a ${plan.supporting}.${accent} ${plan.negativeSpace} The assumption is carried by ${topic}.`
}

function rankedChoices(identity: V2Identity, primaryUse: Map<Block, number>, relationUse: Map<Relation, number>, used: Set<string>) {
  const preferred = new Set(prefer(identity))
  return signatures()
    .filter((choice) => !used.has(choice.signature))
    .filter((choice) => (primaryUse.get(choice.dominant) ?? 0) < PRIMARY_CAP)
    .filter((choice) => (relationUse.get(choice.relation) ?? 0) < RELATION_CAP[choice.relation])
    .map((choice) => ({
      choice,
      score:
        (preferred.has(choice.dominant) ? 8 : 0) +
        (preferred.has(choice.supporting) ? 4 : 0) -
        (primaryUse.get(choice.dominant) ?? 0) * 2 -
        (relationUse.get(choice.relation) ?? 0),
    }))
    .sort((left, right) => right.score - left.score || hash(`${identity.publicCode}:${left.choice.signature}`) - hash(`${identity.publicCode}:${right.choice.signature}`))
}

export function generateDiversityCollection(identities: V2Identity[]): DiversityResult {
  const accepted: DiversityDesign[] = []
  const unresolved: DiversityResult['unresolved'] = []
  const rejected: DiversityResult['rejected'] = []
  const used = new Set<string>()
  const primaryUse = new Map<Block, number>()
  const relationUse = new Map<Relation, number>()
  const labelUse = new Map<string, number>()
  const failureCounts = new Map<string, number>()
  const bump = (layer: string) => failureCounts.set(layer, (failureCounts.get(layer) ?? 0) + 1)

  for (const identity of identities) {
    const ranked = rankedChoices(identity, primaryUse, relationUse, used)
    const passing: Array<{ plan: VisualPlan; svg: string; strokes: Stroke[]; fingerprint: Fingerprint; distance: number }> = []
    let tried = 0
    const consider = (plan: VisualPlan, maxStrokes: number) => {
      if (passing.length >= 3) return
      tried += 1
      const seed = hash(`${identity.publicCode}:${plan.signature}`)
      const artwork = compose(plan, seed)
      if (!readable(artwork.strokes, maxStrokes)) {
        bump('readable')
        return
      }
      const fingerprint = fingerprintOf(artwork.strokes, plan.signature)
      if ((labelUse.get(fingerprint.label) ?? 0) >= 40 && fingerprint.label !== 'mixed') {
        bump('saturation')
        rejected.push({ code: identity.publicCode, against: fingerprint.label, layer: 'composition', detail: `${fingerprint.label} is already saturated.` })
        return
      }
      let nearest = 1
      let blocked: GateFailure | null = null
      for (const prior of accepted) {
        const comparison = compareFingerprints(fingerprint, prior.fingerprint)
        nearest = Math.min(nearest, comparison.distance)
        if (!comparison.pass) {
          blocked = { layer: comparison.layer!, against: prior.code, detail: comparison.detail }
          break
        }
      }
      for (const prior of passing) {
        const comparison = compareFingerprints(fingerprint, prior.fingerprint)
        if (!comparison.pass) {
          blocked = { layer: comparison.layer!, against: prior.plan.signature, detail: comparison.detail }
          break
        }
      }
      if (blocked) {
        bump(blocked.layer)
        if (rejected.length < 120) {
          rejected.push({
            code: identity.publicCode,
            against: blocked.against,
            layer: blocked.layer,
            detail: blocked.detail,
            svg: rejected.filter((entry) => entry.svg).length < 24 ? artwork.svg : undefined,
          })
        }
        return
      }
      passing.push({ plan, svg: artwork.svg, strokes: artwork.strokes, fingerprint, distance: nearest })
    }
    for (const entry of ranked) {
      if (passing.length >= 3 || tried >= 72) break
      consider(planFrom(identity, entry.choice), 22)
    }
    if (passing.length < 3) {
      let accentTries = 0
      for (const entry of ranked) {
        if (passing.length >= 3 || accentTries >= 24) break
        for (const accent of BLOCKS) {
          if (passing.length >= 3 || accentTries >= 24) break
          if (accent === entry.choice.dominant || accent === entry.choice.supporting) continue
          for (const place of [0, 1, 2, 3] as const) {
            if (passing.length >= 3 || accentTries >= 24) break
            const signature = `${entry.choice.signature}|${accent}@${place}`
            if (used.has(signature)) continue
            accentTries += 1
            consider(withAccent(planFrom(identity, entry.choice), accent, place), 32)
          }
        }
      }
    }
    if (passing.length === 0) {
      unresolved.push({ code: identity.publicCode, name: identity.name, reason: `No composition passed the uniqueness gates in ${tried} attempts.` })
      continue
    }
    passing.sort((left, right) => right.distance - left.distance)
    const chosen = passing[0]!
    used.add(chosen.plan.signature)
    primaryUse.set(chosen.plan.dominant, (primaryUse.get(chosen.plan.dominant) ?? 0) + 1)
    relationUse.set(chosen.plan.relation, (relationUse.get(chosen.plan.relation) ?? 0) + 1)
    labelUse.set(chosen.fingerprint.label, (labelUse.get(chosen.fingerprint.label) ?? 0) + 1)
    accepted.push({
      code: identity.publicCode,
      name: identity.name,
      domain: identity.domain,
      plan: chosen.plan,
      svg: chosen.svg,
      fingerprint: chosen.fingerprint,
      explanation: explain(identity, chosen.plan),
      nearest: [],
      candidatesTried: tried,
      alternates: passing.slice(1).map((entry) => ({ signature: entry.plan.signature, svg: entry.svg, distance: entry.distance })),
    })
  }

  const conflicts: DiversityResult['conflicts'] = []
  let comparisons = 0
  for (let left = 0; left < accepted.length; left += 1) {
    const nearest: Array<{ code: string; distance: number }> = []
    for (let right = 0; right < accepted.length; right += 1) {
      if (left === right) continue
      comparisons += left < right ? 1 : 0
      const comparison = compareFingerprints(accepted[left]!.fingerprint, accepted[right]!.fingerprint)
      nearest.push({ code: accepted[right]!.code, distance: comparison.distance })
      if (left < right && !comparison.pass) {
        conflicts.push({ left: accepted[left]!.code, right: accepted[right]!.code, layer: comparison.layer!, detail: comparison.detail })
      }
    }
    nearest.sort((a, b) => a.distance - b.distance)
    accepted[left]!.nearest = nearest.slice(0, 3)
  }
  return { designs: accepted, unresolved, rejected, comparisons: (accepted.length * (accepted.length - 1)) / 2, conflicts, failureCounts: Object.fromEntries(failureCounts) }
}

export function strokesFromSvg(svg: string): Stroke[] {
  const strokes: Stroke[] = []
  for (const match of svg.matchAll(/d="([^"]+)"/g)) {
    const data = match[1] ?? ''
    const numbers = data.match(/-?\d*\.?\d+/g)?.map(Number) ?? []
    const points: Stroke = []
    for (let index = 0; index + 1 < numbers.length; index += 2) points.push([numbers[index]!, numbers[index + 1]!])
    if (points.length > 1) strokes.push(points)
  }
  return strokes
}

export function auditV4Directory(dir: string) {
  const semantics = JSON.parse(readFileSync(join(dir, 'semantics.json'), 'utf8')) as Array<{ code: string; constructorId: string }>
  const legacy = JSON.parse(readFileSync(join(dir, 'uniqueness.json'), 'utf8')) as { unresolved: unknown[] }
  const grouped = new Map<string, string[]>()
  for (const entry of semantics) {
    const list = grouped.get(entry.constructorId) ?? []
    list.push(entry.code)
    grouped.set(entry.constructorId, list)
  }
  let withinPairs = 0
  let withinConflicts = 0
  let acrossPairs = 0
  let acrossConflicts = 0
  const examples: Array<{ left: string; right: string; constructors: string; layer: string; detail: string }> = []
  const fingerprints = new Map<string, Fingerprint>()
  const load = (code: string) => {
    const cached = fingerprints.get(code)
    if (cached) return cached
    const svg = readFileSync(join(dir, 'svgs', `${code}.svg`), 'utf8')
    const print = fingerprintOf(strokesFromSvg(svg), '')
    fingerprints.set(code, print)
    return print
  }
  for (const [constructorId, codes] of grouped) {
    const sample = codes.slice(0, 8)
    for (let left = 0; left < sample.length; left += 1) {
      for (let right = left + 1; right < sample.length; right += 1) {
        withinPairs += 1
        const comparison = compareFingerprints(load(sample[left]!), load(sample[right]!))
        if (!comparison.pass) {
          withinConflicts += 1
          if (examples.length < 24) examples.push({ left: sample[left]!, right: sample[right]!, constructors: constructorId, layer: comparison.layer!, detail: comparison.detail })
        }
      }
    }
  }
  const representatives = [...grouped.entries()].slice(0, 12).map((entry) => entry[1][0]!).filter(Boolean)
  for (let left = 0; left < representatives.length; left += 1) {
    for (let right = left + 1; right < representatives.length; right += 1) {
      acrossPairs += 1
      const comparison = compareFingerprints(load(representatives[left]!), load(representatives[right]!))
      if (!comparison.pass) acrossConflicts += 1
    }
  }
  return {
    legacyUnresolved: legacy.unresolved.length,
    withinPairs,
    withinConflicts,
    withinRate: withinPairs === 0 ? 0 : withinConflicts / withinPairs,
    acrossPairs,
    acrossConflicts,
    acrossRate: acrossPairs === 0 ? 0 : acrossConflicts / acrossPairs,
    examples,
  }
}

export function strokeReport(svg: string) {
  const certificate = strokeCertificate(svg)
  return {
    certificate,
    pass: certificate.every((level) => level.pass),
    groups: (svg.match(/<g\b/g) ?? []).length,
    filled: svg.includes('fill="#') || svg.includes("fill='#"),
  }
}

export function constructionCounts(designs: DiversityDesign[]) {
  const counts = new Map<string, number>()
  for (const design of designs) counts.set(design.plan.dominant, (counts.get(design.plan.dominant) ?? 0) + 1)
  return Object.fromEntries([...counts.entries()].sort((a, b) => b[1] - a[1]))
}

export function listSvgCodes(dir: string) {
  return readdirSync(join(dir, 'svgs')).filter((name) => name.endsWith('.svg'))
}
