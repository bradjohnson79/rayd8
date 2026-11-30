import { useEffect, useRef } from 'react'
import { cellularPosition, PRIME_CELLULAR_FLOW_ENABLED } from '../../../../../api/src/modules/prime/core/cellularFlow.ts'
import { fibonacciFieldTop, locateFibonacciPass } from '../../../../../api/src/modules/prime/core/fibonacci.ts'
import { spectralColorAt } from '../../../../../api/src/modules/prime/core/palette.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const RENDER_CAP = 64

export function FibonacciCanvas({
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
  const propsRef = useRef({ active, readElapsed, prescription, reducedMotion })
  propsRef.current = { active, readElapsed, prescription, reducedMotion }
  const pumpRef = useRef<() => void>(() => undefined)
  const flow = prescription.fibonacciFlow

  useEffect(() => {
    const canvas = canvasRef.current
    if (!PRIME_CELLULAR_FLOW_ENABLED || !canvas || !flow.enabled) {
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
      const current = props.prescription.fibonacciFlow
      const rect = canvas.getBoundingClientRect()
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
      const bitmap = `${Math.floor(rect.width * dpr)}x${Math.floor(rect.height * dpr)}`
      if (canvas.dataset.bitmap !== bitmap) {
        canvas.width = Math.max(1, Math.floor(rect.width * dpr))
        canvas.height = Math.max(1, Math.floor(rect.height * dpr))
        canvas.dataset.bitmap = bitmap
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0)
      context.clearRect(0, 0, rect.width, rect.height)
      const elapsed = props.readElapsed()
      const pass = locateFibonacciPass(elapsed / 1000)
      const top = props.reducedMotion
        ? rect.height * 0.15
        : fibonacciFieldTop({
            progress: pass.progress,
            direction: pass.direction,
            viewportHeight: rect.height,
            fieldHeight: rect.height,
          })
      canvas.dataset.fieldTop = String(Math.round(top))
      canvas.dataset.direction = pass.direction
      canvas.dataset.progress = pass.progress.toFixed(4)
      canvas.dataset.clock = props.reducedMotion ? 'reduced-motion' : 'session'
      const count = Math.min(RENDER_CAP, Math.max(0, current.particleDensity))
      context.lineWidth = 3
      context.lineJoin = 'round'
      let sampleUp = ''
      let sampleDown = ''
      for (let index = 0; index < count; index += 1) {
        const point = cellularPosition({
          index,
          elapsedMs: props.reducedMotion ? 0 : elapsed,
          width: rect.width,
          height: rect.height,
          progress: pass.progress,
          direction: pass.direction,
          intensity: current.flowIntensity,
        })
        if (point.direction === 'up' && !sampleUp) sampleUp = `${point.x.toFixed(1)},${point.y.toFixed(1)}`
        if (point.direction === 'down' && !sampleDown) sampleDown = `${point.x.toFixed(1)},${point.y.toFixed(1)}`
        const radius = 6.2 + ((index * 17) % 5) * 0.7
        const color = spectralColorAt({
          palette: current.palette,
          index,
          elapsedMs: elapsed,
          transitionMs: 5000,
          layerSalt: 3,
          reducedMotion: props.reducedMotion,
        })
        context.beginPath()
        context.arc(point.x, point.y, radius, 0, Math.PI * 2)
        context.globalAlpha = current.opacity
        context.strokeStyle = color.css
        context.shadowColor = color.css
        context.shadowBlur = props.reducedMotion ? 0 : 6
        context.stroke()
      }
      context.globalAlpha = 1
      context.shadowBlur = 0
      canvas.dataset.count = String(count)
      canvas.dataset.sampleUp = sampleUp
      canvas.dataset.sampleDown = sampleDown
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
  }, [flow.enabled])

  useEffect(() => {
    if (PRIME_CELLULAR_FLOW_ENABLED && flow.enabled) pumpRef.current()
  }, [active, flow.enabled, flow.flowIntensity, flow.opacity, flow.particleDensity, reducedMotion])

  if (!PRIME_CELLULAR_FLOW_ENABLED || !flow.enabled) {
    return null
  }

  return (
    <>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="prime-fibonacci-canvas" />
      <div data-testid="prime-fibonacci-field" className="pointer-events-none absolute left-0 top-0 h-full w-full" />
    </>
  )
}
