import { deflateSync, inflateSync } from 'node:zlib'
import { strokesForPlan, type DesignPlan } from './geometryFamilies.js'
import { designSpecFromCode, type DesignSpec, type SigilDomain } from './svg.js'

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let crc = index
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1
    }
    table[index] = crc >>> 0
  }
  return table
})()

function crc32(buffer: Buffer) {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff]! ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Buffer) {
  const typeBuffer = Buffer.from(type)
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length, 0)
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0)
  return Buffer.concat([length, typeBuffer, data, crc])
}

export function encodePng(rgba: Uint8Array, width: number, height: number) {
  const raw = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    const row = y * (width * 4 + 1)
    raw[row] = 0
    rgba.subarray(y * width * 4, (y + 1) * width * 4).forEach((value, index) => {
      raw[row + 1 + index] = value
    })
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
  return png
}

function paeth(left: number, up: number, upLeft: number) {
  const estimate = left + up - upLeft
  const leftDistance = Math.abs(estimate - left)
  const upDistance = Math.abs(estimate - up)
  const upLeftDistance = Math.abs(estimate - upLeft)
  if (leftDistance <= upDistance && leftDistance <= upLeftDistance) return left
  if (upDistance <= upLeftDistance) return up
  return upLeft
}

export function decodePng(png: Buffer): { rgba: Uint8Array; width: number; height: number } | null {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  if (png.length < 8 || !png.subarray(0, 8).equals(signature)) return null
  let offset = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = -1
  let interlace = 0
  const idat: Buffer[] = []
  while (offset + 12 <= png.length) {
    const length = png.readUInt32BE(offset)
    const type = png.subarray(offset + 4, offset + 8).toString('ascii')
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (dataEnd + 4 > png.length) return null
    const data = png.subarray(dataStart, dataEnd)
    if (type === 'IHDR' && data.length >= 13) {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8] ?? 0
      colorType = data[9] ?? -1
      interlace = data[12] ?? 0
    } else if (type === 'IDAT') {
      idat.push(Buffer.from(data))
    } else if (type === 'IEND') {
      break
    }
    offset = dataEnd + 4
  }
  if (width < 1 || height < 1 || bitDepth !== 8 || interlace !== 0) return null
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : colorType === 0 ? 1 : 0
  if (!channels) return null
  let inflated: Buffer
  try {
    inflated = inflateSync(Buffer.concat(idat))
  } catch {
    return null
  }
  const stride = width * channels
  if (inflated.length < (stride + 1) * height) return null
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y += 1) {
    const filter = inflated[y * (stride + 1)] ?? 0
    const source = y * (stride + 1) + 1
    const row = y * stride
    for (let x = 0; x < stride; x += 1) {
      const value = inflated[source + x] ?? 0
      const left = x >= channels ? raw[row + x - channels]! : 0
      const up = y > 0 ? raw[row - stride + x]! : 0
      const upLeft = y > 0 && x >= channels ? raw[row - stride + x - channels]! : 0
      let decoded = value
      if (filter === 1) decoded = (value + left) & 255
      else if (filter === 2) decoded = (value + up) & 255
      else if (filter === 3) decoded = (value + Math.floor((left + up) / 2)) & 255
      else if (filter === 4) decoded = (value + paeth(left, up, upLeft)) & 255
      else if (filter !== 0) return null
      raw[row + x] = decoded
    }
  }
  const rgba = new Uint8Array(width * height * 4)
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const source = pixel * channels
    const target = pixel * 4
    if (colorType === 6) {
      rgba.set(raw.subarray(source, source + 4), target)
    } else if (colorType === 2) {
      rgba[target] = raw[source]!
      rgba[target + 1] = raw[source + 1]!
      rgba[target + 2] = raw[source + 2]!
      rgba[target + 3] = 255
    } else if (colorType === 0) {
      const gray = raw[source]!
      rgba[target] = gray
      rgba[target + 1] = gray
      rgba[target + 2] = gray
      rgba[target + 3] = 255
    } else {
      const gray = raw[source]!
      rgba[target] = gray
      rgba[target + 1] = gray
      rgba[target + 2] = gray
      rgba[target + 3] = raw[source + 1]!
    }
  }
  return { rgba, width, height }
}

export function pngAsSvg(png: Buffer, width: number, height: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><image href="data:image/png;base64,${png.toString('base64')}" width="${width}" height="${height}"/></svg>`
}

function setPixel(rgba: Uint8Array, width: number, x: number, y: number, color: [number, number, number, number]) {
  if (x < 0 || y < 0 || x >= width || y >= rgba.length / 4 / width) {
    return
  }
  const offset = (y * width + x) * 4
  rgba[offset] = color[0]
  rgba[offset + 1] = color[1]
  rgba[offset + 2] = color[2]
  rgba[offset + 3] = color[3]
}

function stamp(rgba: Uint8Array, width: number, x: number, y: number, color: [number, number, number, number]) {
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      setPixel(rgba, width, x + dx, y + dy, color)
    }
  }
}

export function renderSpecRgba(spec: DesignSpec, size = 1024) {
  const rgba = new Uint8Array(size * size * 4)
  const scale = size / 1024
  const color: [number, number, number, number] = [244, 247, 251, 255]
  const center = size / 2

  for (let ring = 1; ring <= spec.rings; ring += 1) {
    const radius = (140 + ring * 90) * scale
    const steps = Math.max(64, Math.round(radius * 2))
    for (let step = 0; step < steps; step += 1) {
      const angle = (Math.PI * 2 * step) / steps
      stamp(rgba, size, Math.round(center + Math.cos(angle) * radius), Math.round(center + Math.sin(angle) * radius), color)
    }
  }

  for (let spoke = 0; spoke < spec.spokes; spoke += 1) {
    const angle = (Math.PI * 2 * spoke) / spec.spokes + (spec.spinDegrees * Math.PI) / 180
    const length = 420 * scale
    for (let step = 0; step <= length; step += 1) {
      stamp(rgba, size, Math.round(center + Math.cos(angle) * step), Math.round(center + Math.sin(angle) * step), color)
    }
  }

  const sides = spec.polygonSides
  const radius = spec.innerRadius * scale
  for (let side = 0; side < sides; side += 1) {
    const a0 = ((Math.PI * 2) / sides) * side + (spec.spinDegrees * Math.PI) / 180
    const a1 = ((Math.PI * 2) / sides) * ((side + 1) % sides) + (spec.spinDegrees * Math.PI) / 180
    const x0 = center + Math.cos(a0) * radius
    const y0 = center + Math.sin(a0) * radius
    const x1 = center + Math.cos(a1) * radius
    const y1 = center + Math.sin(a1) * radius
    const length = Math.hypot(x1 - x0, y1 - y0)
    for (let step = 0; step <= length; step += 1) {
      const t = length === 0 ? 0 : step / length
      stamp(rgba, size, Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color)
    }
  }

  return rgba
}

export function rasterizeStrokes(strokes: Array<{ points: Array<[number, number]>; width: number }>, size = 1024) {
  const rgba = new Uint8Array(size * size * 4)
  const scale = size / 1024
  const color: [number, number, number, number] = [244, 247, 251, 255]
  for (const entry of strokes) {
    const radius = Math.max(1, Math.round((entry.width / 2) * scale))
    for (let index = 1; index < entry.points.length; index += 1) {
      const [x0, y0] = entry.points[index - 1]!
      const [x1, y1] = entry.points[index]!
      const length = Math.hypot((x1 - x0) * scale, (y1 - y0) * scale)
      const steps = Math.max(1, Math.ceil(length))
      for (let step = 0; step <= steps; step += 1) {
        const t = step / steps
        const x = (x0 + (x1 - x0) * t) * scale
        const y = (y0 + (y1 - y0) * t) * scale
        for (let dy = -radius; dy <= radius; dy += 1) {
          for (let dx = -radius; dx <= radius; dx += 1) {
            if (dx * dx + dy * dy > radius * radius) continue
            setPixel(rgba, size, Math.round(x + dx), Math.round(y + dy), color)
          }
        }
      }
    }
  }
  return rgba
}

export function localFamilyRaster(plan: DesignPlan, size = 1024) {
  const rgba = rasterizeStrokes(strokesForPlan(plan), size)
  return { rgba, png: encodePng(rgba, size, size), width: size, height: size }
}

export function localSvgRaster(code: string, domain: SigilDomain, size = 1024) {
  const rgba = renderSpecRgba(designSpecFromCode(code, domain), size)
  return { rgba, png: encodePng(rgba, size, size), width: size, height: size }
}

export interface AlphaReport {
  ok: boolean
  reasons: string[]
}

function pixel(rgba: Uint8Array, width: number, x: number, y: number) {
  const offset = (y * width + x) * 4
  return [rgba[offset] ?? 0, rgba[offset + 1] ?? 0, rgba[offset + 2] ?? 0, rgba[offset + 3] ?? 0] as const
}

export function inspectAlpha(rgba: Uint8Array, width: number, height: number): AlphaReport {
  const reasons: string[] = []
  const corners = [
    pixel(rgba, width, 0, 0),
    pixel(rgba, width, width - 1, 0),
    pixel(rgba, width, 0, height - 1),
    pixel(rgba, width, width - 1, height - 1),
  ]
  if (corners.every((entry) => entry[3] > 250)) {
    reasons.push('opaque corners')
  }

  let opaque = 0
  const colors = new Map<string, number>()
  const sample = Math.max(1, Math.floor(width / 32))
  for (let y = 0; y < height; y += sample) {
    for (let x = 0; x < width; x += sample) {
      const entry = pixel(rgba, width, x, y)
      if (entry[3] > 250) {
        opaque += 1
        const key = `${entry[0]},${entry[1]},${entry[2]}`
        colors.set(key, (colors.get(key) ?? 0) + 1)
      }
    }
  }
  const samples = Math.ceil(width / sample) * Math.ceil(height / sample)
  const dominant = Math.max(0, ...colors.values())
  if (samples > 0 && dominant / samples > 0.9) {
    reasons.push('solid plate')
  }

  const checker = [pixel(rgba, width, 0, 0), pixel(rgba, width, Math.min(width - 1, 8), 0)]
  const period = pixel(rgba, width, Math.min(width - 1, 16), 0)
  const alternates =
    checker[0][3] > 200 &&
    checker[1][3] > 200 &&
    (checker[0][0] !== checker[1][0] || checker[0][1] !== checker[1][1]) &&
    period[0] === checker[0][0] &&
    period[1] === checker[0][1]
  if (alternates && opaque / samples > 0.8) {
    reasons.push('baked checkerboard')
  }

  let marginOpaque = 0
  let marginSamples = 0
  const margin = Math.max(1, Math.floor(Math.min(width, height) * 0.02))
  for (let y = 0; y < height; y += sample) {
    for (let x = 0; x < width; x += sample) {
      const onMargin = x < margin || y < margin || x >= width - margin || y >= height - margin
      if (!onMargin) continue
      marginSamples += 1
      if (pixel(rgba, width, x, y)[3] > 250) marginOpaque += 1
    }
  }
  if (marginSamples > 0 && marginOpaque / marginSamples > 0.7) {
    reasons.push('opaque margin')
  }
  if (opaque === 0) {
    let ink = 0
    for (let index = 3; index < rgba.length && ink < 8; index += 16) {
      if ((rgba[index] ?? 0) > 20) ink += 1
    }
    if (ink < 8) reasons.push('artwork missing')
  }

  return { ok: reasons.length === 0, reasons }
}

export function clearSolidBackground(rgba: Uint8Array, width: number, height: number) {
  const output = new Uint8Array(rgba)
  const seed = pixel(rgba, width, 0, 0)
  if (seed[3] < 20) return output
  const close = (x: number, y: number) => {
    const entry = pixel(output, width, x, y)
    return (
      entry[3] > 200 &&
      Math.abs(entry[0] - seed[0]) < 18 &&
      Math.abs(entry[1] - seed[1]) < 18 &&
      Math.abs(entry[2] - seed[2]) < 18
    )
  }
  const queue: Array<[number, number]> = []
  for (let x = 0; x < width; x += 1) {
    queue.push([x, 0], [x, height - 1])
  }
  for (let y = 0; y < height; y += 1) {
    queue.push([0, y], [width - 1, y])
  }
  const seen = new Uint8Array(width * height)
  while (queue.length > 0) {
    const next = queue.pop()
    if (!next) break
    const [x, y] = next
    if (x < 0 || y < 0 || x >= width || y >= height) continue
    const index = y * width + x
    if (seen[index] || !close(x, y)) continue
    seen[index] = 1
    output[index * 4 + 3] = 0
    queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1])
  }
  return output
}

export interface ArtworkGeometryReport {
  transparencyOk: boolean
  transparencyReasons: string[]
  centered: boolean
  clipped: boolean
  marginClear: boolean
  administratorOnly: readonly ['symbolic relevance', 'visual distinctiveness', 'small-size readability', 'artistic consistency']
  uniquenessScore: null
  note: string
}

export function evaluateArtworkGeometry(rgba: Uint8Array, width: number, height: number): ArtworkGeometryReport {
  const alpha = inspectAlpha(rgba, width, height)
  let weight = 0
  let sumX = 0
  let sumY = 0
  let clipped = false
  const inset = Math.max(1, Math.floor(Math.min(width, height) * 0.03))
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((rgba[(y * width + x) * 4 + 3] ?? 0) < 20) continue
      weight += 1
      sumX += x
      sumY += y
      if (x < inset || y < inset || x >= width - inset || y >= height - inset) clipped = true
    }
  }
  const centerX = width / 2
  const centerY = height / 2
  const dx = weight > 0 ? sumX / weight - centerX : centerX
  const dy = weight > 0 ? sumY / weight - centerY : centerY
  const centered = weight > 0 && Math.hypot(dx, dy) <= Math.min(width, height) * 0.18
  return {
    transparencyOk: alpha.ok,
    transparencyReasons: alpha.reasons,
    centered,
    clipped,
    marginClear: !clipped && !alpha.reasons.includes('opaque margin'),
    administratorOnly: ['symbolic relevance', 'visual distinctiveness', 'small-size readability', 'artistic consistency'],
    uniquenessScore: null,
    note: 'Deterministic checks cover transparency, margins, and clipping. They do not prove symbolic uniqueness.',
  }
}

export function processImageMaster(rgba: Uint8Array, width: number, height: number) {
  let current = rgba
  let report = inspectAlpha(current, width, height)
  if (!report.ok && (report.reasons.includes('opaque corners') || report.reasons.includes('solid plate'))) {
    current = clearSolidBackground(current, width, height)
    report = inspectAlpha(current, width, height)
  }
  return { rgba: current, png: encodePng(current, width, height), width, height, report }
}
