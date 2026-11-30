import { useEffect, useRef, useState } from 'react'
import { borderPresentation } from '../../../../../api/src/modules/prime/core/borderEffect.ts'
import {
  createBreathSegment,
  createGlyphStrength,
  glyphAssignment,
  glyphBreathScale,
  glyphCellWindow,
  glyphFade,
  glyphReshuffle,
  glyphTransitionWindow,
  integrateBreath,
  shownGlyphStrength,
  type BreathSegment,
  type GlyphStrengthEase,
} from '../../../../../api/src/modules/prime/core/glyphMotion.ts'
import { buildHexLattice, glyphFit, hexNeighborSpacing, hexRadiusFromWidth, hexVertices, opaqueInkBounds, responsiveHexWidth } from '../../../../../api/src/modules/prime/core/hex.ts'
import { spectralColorAt } from '../../../../../api/src/modules/prime/core/palette.ts'
import { dropCrossKindArtwork, honeycombGlyphSources, imageGlyphCacheKey, missingImageGlyphs, rememberArtwork } from '../../../../../api/src/modules/prime/core/artworkSeparation.ts'
import { sessionGlyphCycle } from '../../../../../api/src/modules/prime/core/imageGlyphIndex.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'
import { AMRITA_GLYPH_FILES, amritaGlyphUrl } from '../amritaGlyphs'

type GlyphSlot = { assetId: string; image: HTMLImageElement; prepared: HTMLCanvasElement | null; valid: boolean; dark: boolean }

function prepareGlyph(image: HTMLImageElement, slot: GlyphSlot) {
  if (image.naturalWidth <= 0 || image.naturalHeight <= 0) return
  const scratch = document.createElement('canvas')
  scratch.width = image.naturalWidth
  scratch.height = image.naturalHeight
  const scratchContext = scratch.getContext('2d', { willReadFrequently: true })
  if (!scratchContext) return
  scratchContext.drawImage(image, 0, 0)
  try {
    const pixels = scratchContext.getImageData(0, 0, scratch.width, scratch.height).data
    const bounds = opaqueInkBounds(scratch.width, scratch.height, (x, y) => pixels[(y * scratch.width + x) * 4 + 3] ?? 0)
    const prepared = document.createElement('canvas')
    prepared.width = Math.max(1, bounds.width)
    prepared.height = Math.max(1, bounds.height)
    const prep = prepared.getContext('2d')
    if (!prep) return
    prep.drawImage(image, bounds.x, bounds.y, bounds.width, bounds.height, 0, 0, prepared.width, prepared.height)
    const frame = prep.getImageData(0, 0, prepared.width, prepared.height)
    let ink = 0
    let luma = 0
    for (let index = 0; index < frame.data.length; index += 4) {
      const alpha = frame.data[index + 3] ?? 0
      if (alpha <= 16) continue
      ink += 1
      luma += 0.2126 * (frame.data[index] ?? 0) + 0.7152 * (frame.data[index + 1] ?? 0) + 0.0722 * (frame.data[index + 2] ?? 0)
    }
    slot.valid = ink >= 4
    slot.dark = ink > 0 && luma / ink < 80
    if (slot.dark) {
      for (let index = 0; index < frame.data.length; index += 4) {
        if ((frame.data[index + 3] ?? 0) <= 16) continue
        frame.data[index] = Math.min(255, 96 + (frame.data[index] ?? 0) * 0.5)
        frame.data[index + 1] = Math.min(255, 96 + (frame.data[index + 1] ?? 0) * 0.5)
        frame.data[index + 2] = Math.min(255, 96 + (frame.data[index + 2] ?? 0) * 0.5)
      }
      prep.putImageData(frame, 0, 0)
    }
    slot.prepared = prepared
  } catch {
    slot.valid = true
  }
}

export function HexGlyphCanvas({
  active,
  readElapsed,
  prescription,
  reducedMotion,
}: {
  active: boolean
  readElapsed: () => number
  prescription: PrimePrescription
  reducedMotion: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const images = useRef<GlyphSlot[]>([])
  const glyphSource = useRef('amrita')
  const missingGlyphs = useRef<string[]>([])
  const geometry = useRef<{
    key: string
    cells: ReturnType<typeof buildHexLattice>
    vertices: Array<Array<{ x: number; y: number }>>
    bitmap: string
  } | null>(null)
  const propsRef = useRef({ active, readElapsed, prescription, reducedMotion })
  propsRef.current = { active, readElapsed, prescription, reducedMotion }
  const pumpRef = useRef<() => void>(() => undefined)
  const breathRef = useRef<BreathSegment | null>(null)
  const strengthRef = useRef<GlyphStrengthEase | null>(null)
  const heldOrder = useRef<number[] | null>(null)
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
    let cancel = false
    const owned: HTMLImageElement[] = []

    dropCrossKindArtwork()
    const cycle = sessionGlyphCycle(AMRITA_GLYPH_FILES, prescription.hexGrid.glyphPool, prescription.hexGrid.glyphFocus)
    const resolved = honeycombGlyphSources(cycle, prescription.hexGrid.glyphSet)
    missingGlyphs.current = []
    glyphSource.current = 'amrita'
    const unique = [...new Set(resolved.files)]
    const slots = new Map<string, GlyphSlot>()
    let pending = unique.length
    if (pending === 0) setLoaded(0)
    for (const file of unique) {
      rememberArtwork({ kind: 'rayd8-image-glyph', key: imageGlyphCacheKey(file), assetId: file })
      const image = new Image()
      owned.push(image)
      const slot: GlyphSlot = { assetId: file, image, prepared: null, valid: false, dark: false }
      slots.set(file, slot)
      const finish = () => {
        if (!cancel) prepareGlyph(image, slot)
        pending -= 1
        if (pending <= 0 && !cancel) setLoaded(unique.length)
      }
      image.onload = finish
      image.onerror = () => {
        if (!missingGlyphs.current.includes(file)) missingGlyphs.current.push(file)
        finish()
      }
      image.src = amritaGlyphUrl(file)
    }
    images.current = resolved.files.flatMap((file) => {
      const slot = slots.get(file)
      return slot ? [slot] : []
    })

    return () => {
      cancel = true
      for (const image of owned) {
        image.onload = null
        image.onerror = null
      }
    }
  }, [prescription.hexGrid.glyphSet, prescription.hexGrid.glyphFocus, prescription.hexGrid.glyphPool])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !prescription.hexGrid.enabled) {
      return
    }
    const context = canvas.getContext('2d')
    if (!context) {
      return
    }
    let frame = 0
    let running = false
    let stopped = false

    const draw = () => {
      const props = propsRef.current
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const bitmap = `${Math.floor(rect.width * dpr)}x${Math.floor(rect.height * dpr)}`
      if (geometry.current?.bitmap !== bitmap) {
        canvas.width = Math.max(1, Math.floor(rect.width * dpr))
        canvas.height = Math.max(1, Math.floor(rect.height * dpr))
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, rect.width, rect.height)
      const { hexGrid } = props.prescription
      const hexWidth = responsiveHexWidth(hexGrid.tileSize, rect.width)
      const radius = hexRadiusFromWidth(hexWidth)
      const geometryKey = `${Math.round(rect.width)}|${Math.round(rect.height)}|${hexWidth.toFixed(1)}`
      const cached = geometry.current
      const cells = cached?.key === geometryKey ? cached.cells : buildHexLattice(rect.width, rect.height, radius)
      const vertices = cached?.key === geometryKey ? cached.vertices : cells.map((cell) => hexVertices(cell.x, cell.y, radius))
      if (cached?.key !== geometryKey || cached.bitmap !== bitmap) {
        geometry.current = { key: geometryKey, cells, vertices, bitmap }
      }
      const elapsed = props.readElapsed()
      const breathPrevious = breathRef.current ?? createBreathSegment(elapsed, hexGrid.glyphBreathCycleMs)
      breathRef.current = integrateBreath(breathPrevious, elapsed, hexGrid.glyphBreathCycleMs)
      const strengthPrevious = strengthRef.current ?? createGlyphStrength(elapsed, hexGrid.glyphBreathScale)
      const strength = shownGlyphStrength(strengthPrevious, elapsed, hexGrid.glyphBreathScale)
      strengthRef.current = strength.ease
      const breathing = hexGrid.glyphBreathEnabled && !props.reducedMotion
      const scale = breathing ? glyphBreathScale(breathRef.current.phase, strength.shown) : 1
      const breathWave = breathing ? Math.sin(breathRef.current.phase) : 0
      const library = images.current.filter((slot) => slot.valid && slot.image.complete && slot.image.naturalWidth > 0)
      const glyphCount = Math.max(1, library.length)
      const reshuffle = glyphReshuffle(elapsed, hexGrid.glyphIntervalMs)
      const transition = glyphTransitionWindow(reshuffle.interval, hexGrid.glyphTransitionMs)
      let order = glyphAssignment(reshuffle.step, glyphCount, cells.length)
      let previous = reshuffle.step > 0 ? glyphAssignment(reshuffle.step - 1, glyphCount, cells.length) : order
      if (props.reducedMotion) {
        if (!heldOrder.current || heldOrder.current.length !== cells.length) {
          heldOrder.current = order
        }
        order = heldOrder.current
        previous = order
      } else {
        heldOrder.current = null
      }
      const renderedIds = order.map((glyphIndex) => library[glyphIndex]?.assetId).filter((id): id is string => Boolean(id))
      const counts = new Map<string, number>()
      for (const id of renderedIds) counts.set(id, (counts.get(id) ?? 0) + 1)
      canvas.dataset.hexWidth = hexWidth.toFixed(1)
      canvas.dataset.neighborSpacing = hexNeighborSpacing(radius).toFixed(2)
      canvas.dataset.glyphCount = String(new Set(library.map((slot) => slot.assetId)).size)
      canvas.dataset.glyphIds = [...new Set(library.map((slot) => slot.assetId))].join('|')
      canvas.dataset.glyphFocus = hexGrid.glyphFocus
      canvas.dataset.cellCount = String(cells.length)
      canvas.dataset.glyphDistribution = [...counts.entries()].map(([id, count]) => `${id}:${count}`).join('|')
      canvas.dataset.glyphSource = glyphSource.current
      canvas.dataset.artworkKind = 'rayd8-image-glyph'
      canvas.dataset.glyphCatalog = 'amrita-core'
      canvas.dataset.missingGlyphs = missingImageGlyphs([...new Set(library.map((slot) => slot.assetId))], new Set(library.filter((slot) => slot.valid).map((slot) => slot.assetId))).join(',')
      canvas.dataset.breathPhase = breathRef.current.phase.toFixed(3)
      canvas.dataset.breathScale = scale.toFixed(3)
      canvas.dataset.glyphStep = String(props.reducedMotion ? 0 : reshuffle.step)
      canvas.dataset.clock = props.reducedMotion ? 'reduced-motion' : 'session'
      if (cells[0]) {
        canvas.dataset.cell0 = `${cells[0].x.toFixed(2)},${cells[0].y.toFixed(2)}`
      }
      if (cells.length >= 2) {
        const distance = Math.hypot(cells[1]!.x - cells[0]!.x, cells[1]!.y - cells[0]!.y)
        canvas.dataset.neighborDistance = distance.toFixed(2)
      }
      const border = borderPresentation({
        elapsedMs: elapsed,
        effect: hexGrid.borderEffect?.effect ?? 'static',
        pulseMs: hexGrid.borderEffect?.pulseMs ?? 2400,
        reducedMotion: props.reducedMotion,
      })
      canvas.dataset.borderAlpha = border.alpha.toFixed(2)

      cells.forEach((cell, index) => {
        const color = spectralColorAt({
          palette: hexGrid.spectralPalette,
          index,
          elapsedMs: elapsed,
          transitionMs: hexGrid.colorTransitionSpeed,
          layerSalt: 0,
          reducedMotion: props.reducedMotion,
        })
        const outline = vertices[index] ?? hexVertices(cell.x, cell.y, radius)
        context.beginPath()
        outline.forEach((vertex, vertexIndex) => {
          if (vertexIndex === 0) context.moveTo(vertex.x, vertex.y)
          else context.lineTo(vertex.x, vertex.y)
        })
        context.closePath()
        const outlineLift = 1 + (breathing ? 0.035 * breathWave : 0)
        context.globalAlpha = Math.min(1, hexGrid.boundaryOpacity * border.alpha * outlineLift)
        context.strokeStyle = color.css
        context.lineWidth = hexGrid.borderEffect?.thickness ?? hexGrid.outlineWidth ?? 1.25
        context.setLineDash(border.dashOffset > 0 ? [8, 5] : [])
        context.lineDashOffset = border.dashOffset * 24
        context.lineJoin = 'miter'
        context.shadowColor = color.css
        context.shadowBlur = props.reducedMotion ? 0 : Math.min(hexGrid.boundaryGlow, 4)
        context.stroke()
        context.shadowBlur = 0

        const baseline = hexGrid.glyphOpacity ?? 0.92
        if (baseline <= 0 || library.length === 0) return
        const cellWindow = glyphCellWindow(index, reshuffle.step, transition)
        const fade = props.reducedMotion || reshuffle.step === 0 ? 1 : glyphFade(reshuffle.into, cellWindow.delay, cellWindow.fade)
        const glyphAlpha = baseline * (1 + (breathing ? 0.03 * breathWave : 0))
        const paint = (glyphIndex: number, alpha: number) => {
          const slot = library[glyphIndex % library.length]
          if (!slot) return
          const source = slot.prepared ?? slot.image
          const sourceWidth = slot.prepared ? slot.prepared.width : slot.image.naturalWidth
          const sourceHeight = slot.prepared ? slot.prepared.height : slot.image.naturalHeight
          if (sourceWidth <= 0 || sourceHeight <= 0 || alpha <= 0.001) return
          const fitted = glyphFit(sourceWidth, sourceHeight, radius)
          const width = fitted.width * scale
          const height = fitted.height * scale
          context.imageSmoothingEnabled = false
          context.globalAlpha = Math.min(1, alpha)
          context.drawImage(source, cell.x - width / 2, cell.y - height / 2, width, height)
        }
        if (fade < 1) paint(previous[index] ?? 0, glyphAlpha * (1 - fade))
        if (fade > 0) paint(order[index] ?? 0, glyphAlpha * fade)
      })
      context.globalAlpha = 1
    }

    const tick = () => {
      if (stopped || running) return
      running = true
      const step = () => {
        if (stopped) {
          running = false
          return
        }
        const props = propsRef.current
        const hidden = document.visibilityState === 'hidden'
        const animate = props.active && !hidden && !props.reducedMotion
        draw()
        if (!animate) {
          running = false
          return
        }
        frame = window.requestAnimationFrame(step)
      }
      step()
    }
    pumpRef.current = tick
    tick()
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      stopped = true
      window.cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [loaded, prescription.hexGrid.enabled, reducedMotion])

  useEffect(() => {
    if (prescription.hexGrid.enabled) pumpRef.current()
  }, [active, loaded, prescription, reducedMotion, viewport])

  if (!prescription.hexGrid.enabled) {
    return null
  }

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="prime-hex" />
}
