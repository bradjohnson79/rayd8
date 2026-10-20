import { useEffect, useRef, useState } from 'react'
import { borderPresentation, glyphStep } from '../../../../../api/src/modules/prime/core/borderEffect.ts'
import { buildHexLattice, glyphFit, hexNeighborSpacing, hexRadiusFromWidth, hexVertices, responsiveHexWidth } from '../../../../../api/src/modules/prime/core/hex.ts'
import { spectralColorAt } from '../../../../../api/src/modules/prime/core/palette.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'
import { AMRITA_GLYPH_FILES, amritaGlyphUrl } from '../amritaGlyphs'

export function HexGlyphCanvas({
  elapsedMs,
  prescription,
  reducedMotion,
}: {
  elapsedMs: number
  prescription: PrimePrescription
  reducedMotion: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const images = useRef<HTMLImageElement[]>([])
  const geometry = useRef<{
    key: string
    cells: ReturnType<typeof buildHexLattice>
    vertices: Array<Array<{ x: number; y: number }>>
    bitmap: string
  } | null>(null)
  const [loaded, setLoaded] = useState(0)
  const [viewport, setViewport] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) {
      return
    }
    const observer = new ResizeObserver(() => {
      const rect = canvas.getBoundingClientRect()
      setViewport({ width: Math.round(rect.width), height: Math.round(rect.height) })
    })
    observer.observe(canvas)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    let pending = AMRITA_GLYPH_FILES.length
    images.current = AMRITA_GLYPH_FILES.map((file) => {
      const image = new Image()
      const finish = () => {
        pending -= 1
        if (pending <= 0) {
          setLoaded(AMRITA_GLYPH_FILES.length)
        }
      }
      image.onload = finish
      image.onerror = finish
      image.src = amritaGlyphUrl(file)
      return image
    })
  }, [])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !prescription.hexGrid.enabled) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const bitmap = `${Math.floor(rect.width * dpr)}x${Math.floor(rect.height * dpr)}`
    if (geometry.current?.bitmap !== bitmap) {
      canvas.width = Math.max(1, Math.floor(rect.width * dpr))
      canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    }
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, rect.width, rect.height)
    const hexWidth = responsiveHexWidth(prescription.hexGrid.tileSize, rect.width)
    const radius = hexRadiusFromWidth(hexWidth)
    const geometryKey = `${Math.round(rect.width)}|${Math.round(rect.height)}|${hexWidth.toFixed(1)}`
    const cached = geometry.current
    const cells = cached?.key === geometryKey ? cached.cells : buildHexLattice(rect.width, rect.height, radius)
    const vertices = cached?.key === geometryKey ? cached.vertices : cells.map((cell) => hexVertices(cell.x, cell.y, radius))
    if (cached?.key !== geometryKey || cached.bitmap !== bitmap) {
      geometry.current = { key: geometryKey, cells, vertices, bitmap }
    }
    const { hexGrid } = prescription
    canvas.dataset.hexWidth = hexWidth.toFixed(1)
    canvas.dataset.neighborSpacing = hexNeighborSpacing(radius).toFixed(2)
    canvas.dataset.glyphCount = String(AMRITA_GLYPH_FILES.length)
    if (cells.length >= 2) {
      const distance = Math.hypot(cells[1]!.x - cells[0]!.x, cells[1]!.y - cells[0]!.y)
      canvas.dataset.neighborDistance = distance.toFixed(2)
    }
    const boundary = spectralColorAt({
      palette: hexGrid.spectralPalette,
      index: 0,
      elapsedMs,
      transitionMs: hexGrid.colorTransitionSpeed,
      layerSalt: 0,
      reducedMotion,
    })
    const border = borderPresentation({
      elapsedMs,
      effect: hexGrid.borderEffect?.effect ?? 'static',
      pulseMs: hexGrid.borderEffect?.pulseMs ?? 2400,
      reducedMotion,
    })
    const step = glyphStep(elapsedMs, hexGrid.glyphIntervalMs ?? 6000)
    canvas.dataset.boundaryColor = boundary.css
    canvas.dataset.glyphStep = String(step)
    canvas.dataset.borderAlpha = border.alpha.toFixed(2)
    const sample = images.current.find((image) => image.complete && image.naturalWidth > 0)
    const fitted = sample ? glyphFit(sample.naturalWidth, sample.naturalHeight, radius) : null

    cells.forEach((cell, index) => {
      const color = spectralColorAt({
        palette: hexGrid.spectralPalette,
        index,
        elapsedMs,
        transitionMs: hexGrid.colorTransitionSpeed,
        layerSalt: 0,
        reducedMotion,
      })
      const outline = vertices[index] ?? hexVertices(cell.x, cell.y, radius)
      context.beginPath()
      outline.forEach((vertex, vertexIndex) => {
        if (vertexIndex === 0) {
          context.moveTo(vertex.x, vertex.y)
        } else {
          context.lineTo(vertex.x, vertex.y)
        }
      })
      context.closePath()
      context.globalAlpha = hexGrid.boundaryOpacity * border.alpha
      context.strokeStyle = color.css
      context.lineWidth = hexGrid.borderEffect?.thickness ?? hexGrid.outlineWidth ?? 1.25
      context.setLineDash(border.dashOffset > 0 ? [8, 5] : [])
      context.lineDashOffset = border.dashOffset * 24
      context.lineJoin = 'miter'
      context.shadowColor = color.css
      context.shadowBlur = reducedMotion ? 0 : Math.min(hexGrid.boundaryGlow, 4)
      context.stroke()
      context.shadowBlur = 0
      context.globalAlpha = hexGrid.glyphOpacity ?? 0.92

      const image = images.current[(index + step) % images.current.length]
      if (!fitted || !image || !image.complete || image.naturalWidth <= 0 || (hexGrid.glyphOpacity ?? 0.92) <= 0) {
        return
      }
      context.drawImage(image, cell.x - fitted.width / 2, cell.y - fitted.height / 2, fitted.width, fitted.height)
    })
    context.globalAlpha = 1
  }, [elapsedMs, loaded, prescription, reducedMotion, viewport])

  if (!prescription.hexGrid.enabled) {
    return null
  }

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="prime-hex" />
}
