import { deflateSync } from 'node:zlib'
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

  return { ok: reasons.length === 0, reasons }
}
