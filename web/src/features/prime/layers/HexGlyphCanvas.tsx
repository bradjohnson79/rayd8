import { useEffect, useRef } from 'react'
import { buildHexLattice, glyphFit, hexNeighborSpacing, hexVertices } from '../../../../../api/src/modules/prime/core/hex.ts'
import { spectralColorAt } from '../../../../../api/src/modules/prime/core/palette.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const GLYPHS = [
  '/amrita_app/glyphs/HEART.png',
  '/amrita_app/glyphs/BRAIN.png',
  '/amrita_app/glyphs/LUNGS.png',
  '/amrita_app/glyphs/LIVER.png',
  '/amrita_app/glyphs/ANAHATA.png',
  '/amrita_app/glyphs/MULADHARA.png',
]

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
  const images = useRef<Array<HTMLImageElement | null>>([])

  useEffect(() => {
    images.current = GLYPHS.map((src) => {
      const image = new Image()
      image.src = src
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
    canvas.width = Math.max(1, Math.floor(rect.width * dpr))
    canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, rect.width, rect.height)
    const cells = buildHexLattice(rect.width, rect.height, prescription.hexGrid.tileSize)
    const { hexGrid } = prescription
    canvas.dataset.neighborSpacing = hexNeighborSpacing(hexGrid.tileSize).toFixed(2)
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
    canvas.dataset.boundaryColor = boundary.css

    cells.forEach((cell, index) => {
      const color = spectralColorAt({
        palette: hexGrid.spectralPalette,
        index,
        elapsedMs,
        transitionMs: hexGrid.colorTransitionSpeed,
        layerSalt: 0,
        reducedMotion,
      })
      const radius = hexGrid.tileSize - hexGrid.boundaryGlow / 4
      const vertices = hexVertices(cell.x, cell.y, radius)
      context.beginPath()
      vertices.forEach((vertex, vertexIndex) => {
        if (vertexIndex === 0) {
          context.moveTo(vertex.x, vertex.y)
        } else {
          context.lineTo(vertex.x, vertex.y)
        }
      })
      context.closePath()
      context.globalAlpha = hexGrid.boundaryOpacity
      context.strokeStyle = color.css
      context.lineWidth = 2
      context.shadowColor = color.css
      context.shadowBlur = reducedMotion ? 0 : hexGrid.boundaryGlow
      context.stroke()
      context.shadowBlur = 0
      context.globalAlpha = hexGrid.gridOpacity

      const image = images.current[index % images.current.length]
      if (image && image.complete && image.naturalWidth > 0) {
        const fitted = glyphFit(image.naturalWidth, image.naturalHeight, hexGrid.tileSize)
        context.drawImage(image, cell.x - fitted.width / 2, cell.y - fitted.height / 2, fitted.width, fitted.height)
      } else {
        context.fillStyle = '#9fb4c4'
        context.font = '10px sans-serif'
        context.textAlign = 'center'
        context.fillText('TEMP', cell.x, cell.y)
      }
    })
    context.globalAlpha = 1
  }, [elapsedMs, prescription, reducedMotion])

  if (!prescription.hexGrid.enabled) {
    return null
  }

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="prime-hex" />
}
