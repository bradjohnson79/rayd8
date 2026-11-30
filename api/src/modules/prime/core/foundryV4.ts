import { outlinePx } from './amplification.js'
import type { V2Identity } from './foundryV2.js'
import { renderContouredSigil, universalStrokeUnits } from './svg.js'

type Pt = [number, number]
type Stroke = Pt[]
type Grid = Uint8Array

export const V4_CONSTRUCTORS = [
  'vessel-branch',
  'rib-span',
  'hinge-joint',
  'spine-curve',
  'crystal-cluster',
  'strata-fault',
  'wave-packet',
  'pulse-trace',
  'constellation',
  'orbit-arcs',
  'arch-span',
  'stair-ascent',
  'lancet-tracery',
  'ribbon-script',
  'flame-rise',
  'droplet-drift',
  'broken-meander',
  'corridor-labyrinth',
  'seed-chamber',
  'tendril-pair',
  'interlock-knot',
  'cracked-seal',
  'basin-cascade',
  'offset-truss',
  'delta-estuary',
] as const

export type V4Constructor = (typeof V4_CONSTRUCTORS)[number]

const HINTS: Array<[RegExp, V4Constructor[]]> = [
  [/breath|lung|air|diaphragm|rib/, ['rib-span', 'wave-packet', 'delta-estuary']],
  [/heart|pulse|circulat|blood|vessel|warmth/, ['vessel-branch', 'pulse-trace', 'interlock-knot']],
  [/bone|joint|spine|posture|neck|limb/, ['hinge-joint', 'spine-curve', 'stair-ascent']],
  [/hand|foot|grasp|touch/, ['basin-cascade', 'ribbon-script', 'vessel-branch']],
  [/peace|calm|still|rest|sleep/, ['strata-fault', 'seed-chamber', 'broken-meander']],
  [/joy|happi|radian|light|courage/, ['flame-rise', 'constellation', 'crystal-cluster']],
  [/clarity|mind|focus|notice|thought|memory/, ['lancet-tracery', 'constellation', 'corridor-labyrinth']],
  [/prosper|wealth|stabil|harmon|order|home/, ['arch-span', 'offset-truss', 'crystal-cluster']],
  [/water|flow|river|tide|emotion/, ['delta-estuary', 'droplet-drift', 'wave-packet']],
  [/fire|heat|anger|will/, ['flame-rise', 'pulse-trace', 'cracked-seal']],
  [/star|sky|dream|vision/, ['orbit-arcs', 'constellation', 'tendril-pair']],
  [/path|choice|labyrinth|search/, ['corridor-labyrinth', 'broken-meander', 'stair-ascent']],
  [/grow|seed|root|life|vital/, ['seed-chamber', 'tendril-pair', 'vessel-branch']],
  [/voice|word|name|song/, ['ribbon-script', 'wave-packet', 'lancet-tracery']],
]

export interface V4Design {
  code: string
  name: string
  domain: string
  constructorId: V4Constructor
  attempt: number
  explanation: string
  svg: string
  grid: Grid
  poses: Grid[]
  distinct: boolean
  conflict: string | null
  similarity: number
  readable: boolean
}

export interface V4Pair {
  left: string
  right: string
  similarity: number
  reason: string
}

const GRID = 24
const STRONG = 0.64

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

function arc(cx: number, cy: number, rx: number, ry: number, start: number, end: number, steps: number): Stroke {
  const points: Stroke = []
  for (let index = 0; index <= steps; index += 1) {
    const angle = start + ((end - start) * index) / steps
    points.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry])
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

const BUILDERS: Record<V4Constructor, (seed: number) => Stroke[]> = {
  'vessel-branch': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    const grow = (x: number, y: number, angle: number, length: number, depth: number) => {
      const points: Stroke = [[x, y]]
      let cx = x
      let cy = y
      for (let step = 1; step <= 4; step += 1) {
        const wobble = (rand() - 0.5) * 0.55
        cx += Math.cos(angle + wobble) * (length / 4)
        cy += Math.sin(angle + wobble) * (length / 4)
        points.push([cx, cy])
      }
      strokes.push(points)
      if (depth <= 0 || strokes.length > 14) return
      grow(cx, cy, angle - (0.45 + rand() * 0.7), length * (0.5 + rand() * 0.25), depth - 1)
      if (rand() > 0.28) grow(cx, cy, angle + (0.35 + rand() * 0.8), length * (0.42 + rand() * 0.3), depth - 1)
    }
    grow(480 + rand() * 80, 900, -Math.PI / 2 + (rand() - 0.5) * 0.5, 240 + rand() * 40, 4)
    return strokes
  },
  'rib-span': (seed) => {
    const rand = mix(seed)
    const spine: Stroke = []
    const originX = 340 + rand() * 220
    for (let index = 0; index <= 8; index += 1) {
      spine.push([originX + Math.sin(index * 0.45 + rand()) * (30 + rand() * 40), 160 + index * 78])
    }
    const strokes = [spine]
    for (let index = 1; index <= 6; index += 1) {
      const [x, y] = spine[index + 1] ?? spine[spine.length - 1]!
      const reach = 90 + rand() * 160
      const side = index % 2 === 0 ? 1 : -1
      strokes.push(arc(x, y, reach, 28 + rand() * 24, side > 0 ? -0.4 : Math.PI - 0.5, side > 0 ? 0.8 : Math.PI + 0.6, 6))
    }
    return strokes
  },
  'hinge-joint': (seed) => {
    const rand = mix(seed)
    const x = 360 + rand() * 280
    const y = 420 + rand() * 180
    const lean = (rand() - 0.5) * 0.8
    return [
      line(x - 40, y + 280, x + lean * 40, y + 20, 4),
      line(x + 30, y - 20, x + 180 + rand() * 80, y - 220 - rand() * 60, 4),
      arc(x, y, 54 + rand() * 20, 36, 0.2, 2.4, 7),
      line(x - 70, y + 30, x + 90, y - 50, 2),
      line(x + 20, y + 70, x + 140, y + 10, 2),
    ]
  },
  'spine-curve': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    let x = 390 + rand() * 80
    let y = 170
    const lean = (rand() - 0.5) * 36
    for (let index = 0; index < 5; index += 1) {
      x = Math.max(220, Math.min(760, x + lean))
      const width = 34 + rand() * 22
      const height = 36
      strokes.push([
        [x - width, y],
        [x - width * 0.2, y - 10],
        [x + width, y + 6],
        [x + width * 0.3, y + height],
        [x - width * 0.6, y + height - 4],
      ])
      if (index % 2 === 0) {
        const reach = 70 + rand() * 50
        strokes.push(line(x + width, y + 16, Math.min(940, x + width + reach), y - 24, 1))
      }
      y += 130
    }
    return strokes
  },
  'crystal-cluster': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    let x = 180 + rand() * 160
    let y = 220 + rand() * 200
    for (let index = 0; index < 5; index += 1) {
      const sides = 4 + (index % 3)
      const radius = 50 + rand() * 70
      const points: Stroke = []
      const spin = rand() * Math.PI
      for (let side = 0; side < sides; side += 1) {
        const angle = spin + (Math.PI * 2 * side) / sides
        const radiusJitter = radius * (0.65 + rand() * 0.5)
        points.push([x + Math.cos(angle) * radiusJitter, y + Math.sin(angle) * radiusJitter * (0.7 + rand() * 0.4)])
      }
      points.push(points[0]!)
      strokes.push(points)
      x += 90 + rand() * 80
      y += (rand() - 0.4) * 120
    }
    return strokes
  },
  'strata-fault': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    const fault = 380 + rand() * 220
    for (let band = 0; band < 6; band += 1) {
      const y = 180 + band * (80 + rand() * 30)
      const points: Stroke = []
      for (let x = 120; x <= 900; x += 80) {
        const shift = x > fault ? 36 + rand() * 40 : 0
        points.push([x, y + Math.sin(x * 0.01 + band + rand()) * 16 + shift])
      }
      strokes.push(points)
    }
    strokes.push(line(fault, 140, fault + 40 + rand() * 30, 900, 6))
    return strokes
  },
  'wave-packet': (seed) => {
    const rand = mix(seed)
    const plan = seed % 3
    const bands = Array.from({ length: plan === 2 ? 3 : 5 }, (_, band) => {
      const points: Stroke = []
      const amp = 18 + rand() * 28
      const freq = plan === 1 ? 0.004 + band * 0.004 : 0.01 + rand() * 0.008
      const y = 220 + band * (plan === 2 ? 180 : 120)
      for (let x = 160; x <= 880; x += 24) {
        const decay = Math.sin(((x - 160) / 720) * Math.PI)
        points.push([x, y + Math.sin(x * freq + band) * amp * decay])
      }
      return points
    })
    const envelope = arc(512, 512, 340, 260 + rand() * 40, 0.4, Math.PI - 0.2, 8)
    return [...bands, envelope]
  },
  'pulse-trace': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    for (let row = 0; row < 4; row += 1) {
      const points: Stroke = []
      let x = 150
      const y = 180 + row * 180
      const pattern = (seed + row) % 3
      while (x < 860) {
        const gap = 90 + rand() * 70
        points.push([x, y])
        if (pattern === 0) {
          points.push([x + gap * 0.4, y - (40 + rand() * 50)])
          points.push([x + gap * 0.62, y + 18])
        } else if (pattern === 1) {
          points.push([x + gap * 0.3, y - 24])
          points.push([x + gap * 0.48, y - (70 + rand() * 30)])
          points.push([x + gap * 0.66, y + 16])
        } else {
          points.push([x + gap * 0.5, y + (30 + rand() * 24)])
        }
        x += gap
        points.push([x, y])
      }
      strokes.push(points)
    }
    return strokes
  },
  constellation: (seed) => {
    const rand = mix(seed)
    const anchors: Pt[] = [
      [180, 280],
      [420, 140],
      [760, 220],
      [860, 520],
      [640, 860],
      [300, 780],
      [160, 540],
    ]
    const points = anchors.map(([x, y]) => [x + rand() * 70, y + rand() * 70] as Pt)
    points.push([420 + rand() * 180, 400 + rand() * 160])
    points.push([560 + rand() * 80, 520 + rand() * 80])
    const used = new Set<string>()
    const strokes: Stroke[] = []
    const key = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`)
    for (let index = 1; index < points.length; index += 1) {
      let nearest = 0
      let best = Infinity
      for (let other = 0; other < index; other += 1) {
        const distance = Math.hypot(points[index]![0] - points[other]![0], points[index]![1] - points[other]![1])
        if (distance < best) {
          best = distance
          nearest = other
        }
      }
      used.add(key(index, nearest))
      strokes.push([points[nearest]!, points[index]!])
    }
    for (let extra = 0; extra < 3; extra += 1) {
      const a = Math.floor(rand() * points.length)
      const b = Math.floor(rand() * points.length)
      if (a !== b && !used.has(key(a, b))) {
        used.add(key(a, b))
        strokes.push([points[a]!, points[b]!])
      }
    }
    const hull = [points[0]!, points[2]!, points[3]!, points[4]!, points[5]!, points[6]!, points[0]!]
    strokes.unshift(hull)
    return strokes
  },
  'orbit-arcs': (seed) => {
    const rand = mix(seed)
    return [0, 1, 2, 3].map((index) => {
      const cx = 280 + rand() * 460
      const cy = 240 + rand() * 460
      return arc(cx, cy, 70 + rand() * 120, 36 + rand() * 70, rand() * 3, rand() * 2 + 1.2 + index * 0.2, 8)
    })
  },
  'arch-span': (seed) => {
    const rand = mix(seed)
    const plan = seed % 3
    const spring = 620
    const strokes: Stroke[] = []
    const bays = plan === 1 ? 2 : 1
    const span = bays === 2 ? 240 : 460
    let left = plan === 2 ? 300 : 180
    for (let bay = 0; bay < bays; bay += 1) {
      const right = left + span
      const crown = plan === 2 ? spring - 280 : 240 + rand() * 40
      const mid = (left + right) / 2
      if (plan === 2) {
        strokes.push(line(left, spring, mid, crown, 2))
        strokes.push(line(mid, crown, right, spring, 2))
      } else {
        strokes.push(arc(mid, spring, span / 2, spring - crown, Math.PI, 0, 10))
      }
      strokes.push(line(left, spring, left, 860, 1))
      left = right
    }
    strokes.push(line(left, spring, left, 860, 1))
    strokes.push(line(200, 880, 820, 880, 1))
    return strokes
  },
  'stair-ascent': (seed) => {
    const rand = mix(seed)
    const plan = seed % 3
    if (plan === 1) {
      const spiral: Stroke = [[260, 700]]
      let x = 260
      let y = 700
      const legs = [180, 150, 120, 90, 60]
      const directions: Array<[number, number]> = [[1, 0], [0, -1], [-1, 0], [0, -1], [1, 0]]
      legs.forEach((length, index) => {
        x += directions[index]![0] * length
        y += directions[index]![1] * length
        spiral.push([x, y])
      })
      return [spiral, spiral.map(([px, py]) => [px + 28, py - 28] as Pt), line(x, y, x + 50, y - 40, 1), line(260, 700, 260, 780, 1)]
    }
    if (plan === 2) {
      return [
        [[180, 820], [180, 640], [360, 640], [360, 460], [620, 460], [620, 240]],
        [[220, 780], [220, 680], [400, 680], [400, 500], [660, 500], [660, 280]],
        line(180, 820, 300, 820, 1),
        line(620, 240, 760, 180, 1),
      ]
    }
    const steps: Stroke = [[160, 860]]
    let x = 160
    let y = 860
    for (let index = 0; index < 6; index += 1) {
      y -= 70 + rand() * 24
      steps.push([x, y])
      x += 80 + rand() * 30
      steps.push([x, y])
    }
    const rail = steps.map(([px, py]) => [px + 36, py - 48] as Pt)
    return [steps, rail, line(x, y, x + 70, y - 20, 1), line(160, 860, 220, 900, 1)]
  },
  'lancet-tracery': (seed) => {
    const rand = mix(seed)
    const lights = 1 + (seed % 3)
    const base = 840
    const width = lights === 1 ? 280 : 160
    let left = 512 - (lights * width) / 2
    const strokes: Stroke[] = []
    for (let light = 0; light < lights; light += 1) {
      const right = left + width - 24
      const spring = 520 - light * 10
      const crown = 200 + rand() * 30
      const mid = (left + right) / 2
      strokes.push([[left, base], [left, spring], ...arc(mid, spring, (right - left) / 2, spring - crown, Math.PI, 0, 7).slice(1), [right, base]])
      strokes.push(line(mid, crown + 36, mid, base - 40, 1))
      left = right + 70
    }
    return strokes
  },
  'ribbon-script': (seed) => {
    const rand = mix(seed)
    const points: Stroke = []
    let x = 160
    let y = 300 + rand() * 200
    points.push([x, y])
    for (let index = 0; index < 7; index += 1) {
      x += 80 + rand() * 50
      y += (rand() - 0.5) * 180
      points.push([x, Math.max(160, Math.min(880, y))])
    }
    const ticks = points.slice(1, -1).map((point, index) => {
      const prev = points[index]!
      const angle = Math.atan2(point[1] - prev[1], point[0] - prev[0]) + Math.PI / 2
      return line(point[0], point[1], point[0] + Math.cos(angle) * (24 + rand() * 30), point[1] + Math.sin(angle) * 28, 1)
    })
    return [points, ...ticks]
  },
  'flame-rise': (seed) => {
    const rand = mix(seed)
    const tongue = (cx: number, height: number, width: number, base: number) => {
      const points: Stroke = []
      for (let index = 0; index <= 8; index += 1) {
        const t = index / 8
        const side = index < 4 ? -1 : 1
        points.push([cx + side * Math.sin(t * Math.PI) * width, base - t * height])
      }
      return points
    }
    const cx = 420 + rand() * 140
    return [
      tongue(cx, 560, 70 + rand() * 20, 860),
      tongue(cx - 120, 280, 36, 800),
      tongue(cx + 130, 240 + rand() * 40, 30, 820),
      arc(cx, 860, 90, 28, 0.2, Math.PI - 0.2, 5),
    ]
  },
  'droplet-drift': (seed) => {
    const rand = mix(seed)
    return Array.from({ length: 4 }, (_, index) => {
      const cx = 200 + index * 160 + rand() * 40
      const cy = 240 + rand() * 420
      const radius = 36 + rand() * 40
      return [
        ...arc(cx, cy + 10, radius, radius * 0.85, 0.3, Math.PI * 2 - 0.2, 8),
        [cx, cy - radius * 1.7],
      ]
    })
  },
  'broken-meander': (seed) => {
    const rand = mix(seed)
    const path = (x: number, y: number, xStep: number, yStep: number) => {
      const points: Stroke = [[x, y]]
      let horizontal = seed % 2 === 0
      for (let index = 0; index < 6; index += 1) {
        const span = 80 + rand() * 40
        if (horizontal) x += xStep * span
        else y += yStep * span
        x = Math.max(160, Math.min(880, x))
        y = Math.max(160, Math.min(880, y))
        if (index !== 2 + (seed % 3)) points.push([x, y])
        horizontal = !horizontal
      }
      return points
    }
    const upper = path(180, 220 + rand() * 40, 1, 1)
    const lower = path(200, 560 + rand() * 40, seed % 2 === 0 ? 1 : -1, 0.6)
    return [
      upper,
      lower,
      line(upper[2]![0], upper[2]![1], lower[1]![0], lower[1]![1], 1),
      line(840, 180, 860, 420, 1),
    ]
  },
  'corridor-labyrinth': (seed) => {
    const rand = mix(seed)
    const plan = seed % 3
    if (plan === 0) {
      return [
        [[180, 200], [820, 200], [820, 420], [300, 420], [300, 700], [760, 700]],
        [[180, 320], [640, 320], [640, 560], [420, 560]],
        line(300, 420, 300, 200, 1),
        line(760, 700, 760, 860, 1),
      ]
    }
    if (plan === 1) {
      const shift = 40 + rand() * 80
      return [
        [[200, 180], [200, 820], [480, 820], [480, 360], [760, 360]],
        [[340, 180], [340, 640], [700, 640], [700, 820]],
        line(480, 360, 480, 180 + shift, 1),
        line(700, 640, 860, 640, 1),
      ]
    }
    return [
      [[180, 240], [700, 240], [700, 480], [320, 480], [320, 760], [820, 760]],
      [[180, 400], [520, 400], [520, 640]],
      line(700, 240, 860, 240, 1),
      line(320, 760, 320, 880, 1),
    ]
  },
  'seed-chamber': (seed) => {
    const rand = mix(seed)
    const cells = 4 + (seed % 3)
    const centers: Pt[] = []
    for (let index = 0; index < cells; index += 1) {
      const angle = (Math.PI * 2 * index) / cells + rand() * 0.4
      const dist = 70 + rand() * 50
      centers.push([512 + Math.cos(angle) * dist, 500 + Math.sin(angle) * dist * 0.75])
    }
    const walls = centers.map(([cx, cy]) => arc(cx, cy, 34 + rand() * 16, 24 + rand() * 12, rand() * 1.5, rand() * 1.5 + 3.6, 7))
    const seams = centers.slice(0, -1).map((center, index) => line(center[0], center[1], centers[index + 1]![0], centers[index + 1]![1], 2))
    return [...walls, ...seams]
  },
  'tendril-pair': (seed) => {
    const rand = mix(seed)
    const spiral = (cx: number, cy: number, turns: number, direction: number, reach: number) => {
      const points: Stroke = []
      const steps = 16
      for (let index = 0; index <= steps; index += 1) {
        const t = index / steps
        const radius = 18 + t * reach
        const angle = direction * t * turns * Math.PI * 2 + rand()
        points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * 0.85])
      }
      return points
    }
    return [
      spiral(300, 680, 1.2, 1, 80 + rand() * 20),
      spiral(720, 300, 0.9, -1, 70 + rand() * 24),
      spiral(520, 500, 0.6, seed % 2 === 0 ? 1 : -1, 36),
      line(300, 680, 460, 560, 2),
    ]
  },
  'interlock-knot': (seed) => {
    const rand = mix(seed)
    const plan = seed % 3
    if (plan === 0) {
      return [
        arc(360, 420, 90, 60, 0.2, 5.2, 12),
        arc(560, 560, 90, 60, 1.2, 6.4, 12),
        arc(470, 490, 40, 24, 0, 4.2, 6),
        line(300, 470, 640, 500, 2),
      ]
    }
    if (plan === 1) {
      return [
        [[220, 280], [220, 640], [460, 640], [460, 420]],
        [[360, 760], [360, 360], [620, 360], [620, 680]],
        [[540, 240], [540, 560], [800, 560], [800, 380]],
        line(460, 420, 360, 360, 1),
      ]
    }
    return [
      arc(320, 360, 70, 50, 0.4, 5.4, 10),
      arc(520, 500, 70, 50, 2.4, 7.2, 10),
      arc(700, 660, 60, 44, 0.8, 5, 10),
      line(380, 400, 650, 620, 2),
    ]
  },
  'cracked-seal': (seed) => {
    const rand = mix(seed)
    const cx = 512
    const cy = 500
    const ring = (scale: number, count: number) => {
      const points: Stroke = []
      for (let index = 0; index <= count; index += 1) {
        const angle = (Math.PI * 2 * index) / count + rand() * 0.2
        const radius = (150 + rand() * 40) * scale
        points.push([cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius * (0.8 + rand() * 0.15)])
      }
      return points
    }
    const crack = (angle: number) => {
      const points: Stroke = []
      let radius = 40
      for (let index = 0; index < 5; index += 1) {
        const turn = angle + (rand() - 0.5) * 0.7
        points.push([cx + Math.cos(turn) * radius, cy + Math.sin(turn) * radius])
        radius += 36
      }
      return points
    }
    return [ring(1.35, 6 + (seed % 3)), ring(0.72, 5), crack(0.4 + rand()), crack(2.4 + rand())]
  },
  'basin-cascade': (seed) => {
    const rand = mix(seed)
    const strokes: Stroke[] = []
    let y = 180
    let x = 200 + rand() * 80
    for (let index = 0; index < 4; index += 1) {
      const width = 80 + rand() * 90
      strokes.push(arc(x + width / 2, y, width / 2, 28 + rand() * 16, 0.15, Math.PI - 0.15, 6))
      const nextX = x + (rand() - 0.3) * 80
      const nextY = y + 140
      strokes.push(line(x + width * 0.7, y + 20, nextX + 20, nextY - 20, 2))
      x = nextX
      y = nextY
    }
    return strokes
  },
  'offset-truss': (seed) => {
    const rand = mix(seed)
    const bays = 3 + (seed % 3)
    const left = 160
    const right = 880
    const top = 280 + rand() * 30
    const bottom = 760
    const step = (right - left) / bays
    const strokes: Stroke[] = [line(left, top, right, top + 20, 1), line(left, bottom, right, bottom - 30, 1)]
    for (let bay = 0; bay <= bays; bay += 1) {
      const x = left + bay * step
      strokes.push(line(x, top, x + 16, bottom, 1))
      if (bay < bays) {
        const rise = bay % 2 === 0
        strokes.push(line(x, rise ? bottom : top, x + step, rise ? top : bottom, 1))
      }
    }
    return strokes
  },
  'delta-estuary': (seed) => {
    const rand = mix(seed)
    const fork = (x: number, y: number, spread: number) => [
      line(x, y, x - spread, y + 180, 3),
      line(x, y, x + spread * (0.4 + rand()), y + 200, 3),
    ]
    const upper = fork(500, 180, 80 + rand() * 40)
    const lower = fork(420 + rand() * 80, 460, 120)
    const island = arc(560, 620, 50, 24, 0.2, 2.6, 5)
    return [line(500, 140, 500, 220, 1), ...upper, ...lower, island]
  },
}

function occupy(strokes: Stroke[]) {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const stroke of strokes) {
    for (const [x, y] of stroke) {
      minX = Math.min(minX, x)
      minY = Math.min(minY, y)
      maxX = Math.max(maxX, x)
      maxY = Math.max(maxY, y)
    }
  }
  const scale = Math.min(700 / Math.max(1, maxX - minX), 700 / Math.max(1, maxY - minY))
  const centerX = (minX + maxX) / 2
  const centerY = (minY + maxY) / 2
  return strokes.map((stroke) => stroke.map(([x, y]) => [512 + (x - centerX) * scale, 512 + (y - centerY) * scale] as Pt))
}

function inside(strokes: Stroke[]) {
  return strokes.every((stroke) => stroke.every(([x, y]) => x >= 48 && y >= 48 && x <= 976 && y <= 976))
}

function separated(strokes: Stroke[]) {
  let close = 0
  let samples = 0
  const body = (stroke: Stroke) => stroke.filter((_, index) => index % 2 === 0 && index !== 0 && index !== stroke.length - 1)
  for (let left = 0; left < strokes.length; left += 1) {
    for (let right = left + 1; right < strokes.length; right += 1) {
      for (const [x0, y0] of body(strokes[left]!)) {
        for (const [x1, y1] of body(strokes[right]!)) {
          samples += 1
          if (Math.hypot(x1 - x0, y1 - y0) < 22) close += 1
        }
      }
    }
  }
  return samples === 0 || close / samples < 0.08
}

function readable(strokes: Stroke[]) {
  if (strokes.length < 4 || strokes.length > 18) return false
  if (!inside(strokes) || !separated(strokes)) return false
  const grid = raster(strokes)
  let filled = 0
  for (const cell of grid) if (cell) filled += 1
  const fill = filled / grid.length
  if (fill < 0.06 || fill > 0.3) return false
  let dominant = 0
  for (const stroke of strokes) {
    const one = raster([stroke])
    let shared = 0
    for (let index = 0; index < one.length; index += 1) if (one[index] && grid[index]) shared += 1
    dominant = Math.max(dominant, shared / filled)
  }
  return dominant <= 0.62
}

function raster(strokes: Stroke[]) {
  const grid = new Uint8Array(GRID * GRID)
  const scale = GRID / 1024
  const plot = (x0: number, y0: number, x1: number, y1: number) => {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * scale))
    for (let step = 0; step <= steps; step += 1) {
      const t = step / steps
      const x = Math.max(0, Math.min(GRID - 1, Math.round((x0 + (x1 - x0) * t) * scale)))
      const y = Math.max(0, Math.min(GRID - 1, Math.round((y0 + (y1 - y0) * t) * scale)))
      grid[y * GRID + x] = 1
    }
  }
  for (const stroke of strokes) {
    for (let index = 1; index < stroke.length; index += 1) {
      plot(stroke[index - 1]![0], stroke[index - 1]![1], stroke[index]![0], stroke[index]![1])
    }
  }
  return grid
}

function transform(grid: Grid, kind: number) {
  const next = new Uint8Array(GRID * GRID)
  for (let y = 0; y < GRID; y += 1) {
    for (let x = 0; x < GRID; x += 1) {
      let nx = x
      let ny = y
      if (kind >= 4) nx = GRID - 1 - x
      const turn = kind % 4
      for (let step = 0; step < turn; step += 1) {
        const swap = nx
        nx = ny
        ny = GRID - 1 - swap
      }
      next[ny * GRID + nx] = grid[y * GRID + x]!
    }
  }
  return next
}

function posesOf(grid: Grid) {
  const poses = [grid]
  for (let kind = 1; kind < 8; kind += 1) poses.push(transform(grid, kind))
  return poses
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

export function silhouetteSimilarity(left: Grid, right: Grid) {
  let best = 0
  for (const pose of posesOf(right)) best = Math.max(best, overlap(left, pose))
  return best
}

function similarityAgainst(left: Grid, poses: Grid[]) {
  let best = 0
  for (const pose of poses) best = Math.max(best, overlap(left, pose))
  return best
}

function svgFor(strokes: Stroke[]) {
  const paths = strokes.map((stroke) => stroke.map((point, index) => `${index === 0 ? 'M' : 'L'}${point[0].toFixed(1)} ${point[1].toFixed(1)}`).join(' '))
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">',
    '<g fill="none" stroke="#f4f7fb" stroke-linecap="round" stroke-linejoin="round" stroke-width="8">',
    ...paths.map((path) => `<path d="${path}"/>`),
    '</g></svg>',
  ].join('')
}

function preference(identity: V2Identity) {
  const text = `${identity.name} ${identity.description} ${identity.keywords.join(' ')}`.toLowerCase()
  const ranked: V4Constructor[] = []
  for (const [pattern, constructors] of HINTS) {
    if (pattern.test(text)) ranked.push(...constructors)
  }
  const start = hash(identity.publicCode) % V4_CONSTRUCTORS.length
  for (let index = 0; index < V4_CONSTRUCTORS.length; index += 1) {
    ranked.push(V4_CONSTRUCTORS[(start + index) % V4_CONSTRUCTORS.length]!)
  }
  return [...new Set(ranked)]
}

function explain(identity: V2Identity, constructorId: V4Constructor) {
  return `${identity.name} is drawn as ${constructorId.replaceAll('-', ' ')}, from its ${identity.domain} assumption rather than a shared radial template.`
}

export function strokeCertificate(svg: string) {
  return [1, 2, 3, 4, 5, 6, 7, 8].map((level) => {
    const rendered = renderContouredSigil(svg, outlinePx(level))
    const widths = [...rendered.matchAll(/stroke-width="([0-9.]+)"/g)].map((match) => match[1] ?? '')
    const expected = universalStrokeUnits(level).toFixed(2)
    return {
      level,
      expected,
      groups: rendered.match(/<g\b/g)?.length ?? 0,
      whiteUnderlay: rendered.includes('stroke="#ffffff"'),
      pass: new Set(widths).size === 1 && widths[0] === expected && (rendered.match(/<g\b/g)?.length ?? 0) === 1 && !rendered.includes('stroke="#ffffff"'),
    }
  })
}

export function generateV4Collection(identities: V2Identity[]) {
  const designs: V4Design[] = []
  const usage = new Map<V4Constructor, number>()
  for (const identity of identities) {
    const preferred = new Set(preference(identity).slice(0, 3))
    const ranked = [...V4_CONSTRUCTORS].sort((left, right) => {
      const leftLoad = (usage.get(left) ?? 0) >= 16 ? 1 : 0
      const rightLoad = (usage.get(right) ?? 0) >= 16 ? 1 : 0
      if (leftLoad !== rightLoad) return leftLoad - rightLoad
      const meaning = Number(preferred.has(right)) - Number(preferred.has(left))
      if (meaning !== 0) return meaning
      return (usage.get(left) ?? 0) - (usage.get(right) ?? 0)
    })
    let chosen: V4Design | null = null
    let fallback: V4Design | null = null
    let attempt = 0
    for (const constructorId of ranked) {
      for (let variant = 0; variant < 18; variant += 1) {
        attempt += 1
        const seed = hash(`${identity.publicCode}:${constructorId}:${variant}`)
        const strokes = occupy(BUILDERS[constructorId](seed))
        if (!readable(strokes)) continue
        const grid = raster(strokes)
        const poses = posesOf(grid)
        let conflict: string | null = null
        let similarity = 0
        for (const prior of designs) {
          const score = similarityAgainst(grid, prior.poses)
          if (score > similarity) similarity = score
          const samePlan = prior.constructorId === constructorId && score >= 0.5
          if (score >= STRONG || samePlan) {
            conflict = prior.code
            break
          }
        }
        const design: V4Design = {
          code: identity.publicCode,
          name: identity.name,
          domain: identity.domain,
          constructorId,
          attempt,
          explanation: explain(identity, constructorId),
          svg: svgFor(strokes),
          grid,
          poses,
          distinct: conflict === null,
          conflict,
          similarity: Math.round(similarity * 1000) / 1000,
          readable: true,
        }
        if (design.distinct) {
          chosen = design
          break
        }
        if (!fallback || design.similarity < fallback.similarity) fallback = design
      }
      if (chosen) break
    }
    const design = chosen ?? fallback
    if (!design) throw new Error(`No readable construction for ${identity.publicCode}.`)
    usage.set(design.constructorId, (usage.get(design.constructorId) ?? 0) + 1)
    designs.push(design)
  }

  const pairs: V4Pair[] = []
  for (let left = 0; left < designs.length; left += 1) {
    for (let right = left + 1; right < designs.length; right += 1) {
      const similarity = similarityAgainst(designs[left]!.grid, designs[right]!.poses)
      if (similarity >= STRONG) {
        pairs.push({
          left: designs[left]!.code,
          right: designs[right]!.code,
          similarity: Math.round(similarity * 1000) / 1000,
          reason: 'Rotation-invariant silhouette overlap is above the distinct threshold.',
        })
      }
    }
  }
  return { designs, pairs, comparisons: (designs.length * (designs.length - 1)) / 2 }
}
