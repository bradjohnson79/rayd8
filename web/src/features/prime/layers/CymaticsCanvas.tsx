import { useEffect, useRef } from 'react'
import {
  createCymaticPhase,
  cymaticPace,
  cymaticVisualSample,
  formulaPattern,
  integrateCymaticPhase,
  type CymaticPhaseSegment,
} from '../../../../../api/src/modules/prime/core/audio.ts'
import { createBreathSegment, integrateBreath, type BreathSegment } from '../../../../../api/src/modules/prime/core/glyphMotion.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const VERTEX = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`

const FRAGMENT = `
precision mediump float;
uniform vec2 u_resolution;
uniform float u_travel;
uniform float u_cross;
uniform float u_angle;
uniform float u_radial;
uniform float u_envelope;
uniform float u_evolve;
uniform float u_n;
uniform float u_m;
uniform float u_opacity;
uniform float u_circle;
uniform float u_intensity;
uniform float u_preset;
uniform float u_breath;
uniform float u_tempo;
float ridge(float wave, float width) {
  return 1.0 - smoothstep(0.0, width * 2.0, abs(wave));
}
void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  vec2 centered = (uv - 0.5) * (u_resolution / min(u_resolution.x, u_resolution.y));
  float radius = length(centered);
  float angle = atan(centered.y, centered.x);
  float intensity = clamp(u_intensity, 0.0, 1.0);
  float preset = clamp(u_preset, 0.0, 2.0);
  float rise = smoothstep(0.25, 1.05, preset) * (1.0 - smoothstep(1.15, 1.9, preset));
  float warm = smoothstep(1.15, 1.95, preset);
  float still = 1.0 - smoothstep(0.25, 1.15, preset);
  float expand = 1.0 + (0.16 + 0.1 * intensity) * u_envelope;
  float edge = 1.0 - smoothstep(0.72, 1.05, radius);
  float stillRings = ridge(sin(radius * mix(16.0, 24.0, expand) - u_radial * 0.2), 0.1);
  float stillPetal = ridge(sin(angle * 6.0) * 0.45 + sin(radius * 20.0 * expand - u_angle * 0.15), 0.16) * 0.4;
  float stillField = max(stillRings, stillPetal);
  float riseWave = ridge(sin(radius * mix(18.0, 28.0, intensity) - u_radial), 0.11);
  float riseWave2 = ridge(sin(radius * 12.0 - u_radial * 0.68), 0.13) * 0.72;
  float riseField = max(riseWave, riseWave2);
  float warmA = ridge(sin(radius * 15.0 * expand - u_radial * 0.5), 0.15);
  float warmB = ridge(sin(radius * 22.0 * expand - u_cross), 0.17) * 0.7;
  float warmPetal = ridge(sin(angle * 8.0) * sin(radius * 11.0 * expand - u_angle * 0.35), 0.18) * 0.55;
  float warmField = max(max(warmA, warmB), warmPetal);
  float field = mix(mix(stillField, riseField, clamp(preset, 0.0, 1.0)), warmField, warm);
  field = mix(field, riseField, rise * 0.6);
  field *= edge;
  float glow = 1.0 + 0.04 * u_breath;
  float shown = min(u_opacity * 1.1, 1.0);
  float pulseMix = 1.0 - min(abs(u_tempo - 1.0), 1.0);
  float beat = 0.55 + 0.45 * clamp(u_envelope * 0.5 + 0.5, 0.0, 1.0);
  float alphaCap = min(shown * mix(1.0, beat, pulseMix), 1.0);
  float alpha = min(field * alphaCap * glow, alphaCap);
  vec3 color = vec3(0.78, 0.93, 1.0) * alpha;
  gl_FragColor = vec4(color, alpha);
}
`

function drawFallback(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  _geometry: 'square' | 'circle',
  opacity: number,
) {
  context.clearRect(0, 0, width, height)
  const cx = width / 2
  const cy = height / 2
  const unit = Math.min(width, height)
  const shown = Math.min(1, opacity * 1.1)
  context.strokeStyle = `rgba(186, 224, 255, ${shown})`
  context.lineWidth = 4
  for (let ring = 1; ring <= 8; ring += 1) {
    context.beginPath()
    context.arc(cx, cy, ring * unit * 0.08, 0, Math.PI * 2)
    context.stroke()
  }
  context.globalAlpha = 0.85
  context.fillStyle = 'rgba(255,255,255,0.8)'
  context.font = '14px sans-serif'
  context.fillText('Static pattern. This browser is not animating cymatics.', 16, height - 18)
  context.globalAlpha = 1
}

function frameSize(rect: DOMRect) {
  const scale = Math.min(1.25, window.devicePixelRatio || 1, 960 / Math.max(1, rect.width))
  return {
    width: Math.max(1, Math.floor(rect.width * scale)),
    height: Math.max(1, Math.floor(rect.height * scale)),
  }
}

function presetIndex(formula: PrimePrescription['cymatics']['formula']) {
  if (formula === 'demo-rise') return 1
  if (formula === 'demo-warm') return 2
  return 0
}

export function CymaticsCanvas({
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
  const phaseRef = useRef<CymaticPhaseSegment | null>(null)
  const breathRef = useRef<BreathSegment | null>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !prescription.cymatics.enabled) {
      return
    }
    const rect = canvas.getBoundingClientRect()
    const size = frameSize(rect)
    canvas.width = size.width
    canvas.height = size.height
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: false, alpha: true, premultipliedAlpha: true })
    if (!gl) {
      const context = canvas.getContext('2d')
      if (context) {
        drawFallback(context, canvas.width, canvas.height, prescription.cymatics.geometry, prescription.cymatics.opacity)
      }
      canvas.dataset.renderer = 'canvas-2d'
      canvas.dataset.limitation = 'static'
      return
    }

    const vertex = gl.createShader(gl.VERTEX_SHADER)
    const fragment = gl.createShader(gl.FRAGMENT_SHADER)
    const program = gl.createProgram()
    if (!vertex || !fragment || !program) {
      return
    }
    gl.shaderSource(vertex, VERTEX)
    gl.shaderSource(fragment, FRAGMENT)
    gl.compileShader(vertex)
    gl.compileShader(fragment)
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const context = canvas.getContext('2d')
      if (context) {
        drawFallback(context, canvas.width, canvas.height, prescription.cymatics.geometry, prescription.cymatics.opacity)
      }
      canvas.dataset.renderer = 'canvas-2d'
      canvas.dataset.limitation = 'static'
      return
    }
    gl.useProgram(program)
    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    const location = gl.getAttribLocation(program, 'a_position')
    gl.enableVertexAttribArray(location)
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0)
    gl.disable(gl.BLEND)
    gl.clearColor(0, 0, 0, 0)
    const uniforms = {
      resolution: gl.getUniformLocation(program, 'u_resolution'),
      travel: gl.getUniformLocation(program, 'u_travel'),
      cross: gl.getUniformLocation(program, 'u_cross'),
      angle: gl.getUniformLocation(program, 'u_angle'),
      radial: gl.getUniformLocation(program, 'u_radial'),
      envelope: gl.getUniformLocation(program, 'u_envelope'),
      evolve: gl.getUniformLocation(program, 'u_evolve'),
      n: gl.getUniformLocation(program, 'u_n'),
      m: gl.getUniformLocation(program, 'u_m'),
      opacity: gl.getUniformLocation(program, 'u_opacity'),
      circle: gl.getUniformLocation(program, 'u_circle'),
      intensity: gl.getUniformLocation(program, 'u_intensity'),
      preset: gl.getUniformLocation(program, 'u_preset'),
      breath: gl.getUniformLocation(program, 'u_breath'),
      tempo: gl.getUniformLocation(program, 'u_tempo'),
    }
    let frame = 0
    let running = false
    let stopped = false
    let shownN = formulaPattern(prescription.cymatics.formula).n
    let shownM = formulaPattern(prescription.cymatics.formula).m

    const draw = () => {
      const props = propsRef.current
      const current = props.prescription.cymatics
      const hex = props.prescription.hexGrid
      const target = formulaPattern(current.formula)
      shownN += (target.n - shownN) * 0.08
      shownM += (target.m - shownM) * 0.08
      const elapsed = props.readElapsed()
      const motion = props.reducedMotion ? 0 : current.motion
      const pace = cymaticPace(current.formula)
      const tempo = current.tempo
      const previous = phaseRef.current ?? createCymaticPhase(elapsed, motion, pace)
      phaseRef.current = integrateCymaticPhase(previous, elapsed, motion, pace, tempo)
      const sample = cymaticVisualSample(phaseRef.current.phase, tempo)
      const breathOn = hex.glyphBreathEnabled && !props.reducedMotion
      const breathPrevious = breathRef.current ?? createBreathSegment(elapsed, hex.glyphBreathCycleMs)
      breathRef.current = integrateBreath(breathPrevious, elapsed, hex.glyphBreathCycleMs)
      const breath = breathOn ? Math.sin(breathRef.current.phase) : 0
      const intensity = current.patternResponse
      const view = canvas.getBoundingClientRect()
      const nextSize = frameSize(view)
      if (canvas.width !== nextSize.width || canvas.height !== nextSize.height) {
        canvas.width = nextSize.width
        canvas.height = nextSize.height
      }
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform2f(uniforms.resolution, canvas.width, canvas.height)
      gl.uniform1f(uniforms.travel, sample.travel)
      gl.uniform1f(uniforms.cross, sample.cross)
      gl.uniform1f(uniforms.angle, sample.angle)
      gl.uniform1f(uniforms.radial, sample.radial)
      gl.uniform1f(uniforms.envelope, sample.envelope)
      gl.uniform1f(uniforms.evolve, sample.evolve)
      gl.uniform1f(uniforms.n, shownN)
      gl.uniform1f(uniforms.m, shownM)
      gl.uniform1f(uniforms.opacity, current.opacity)
      gl.uniform1f(uniforms.circle, current.geometry === 'circle' ? 1 : 0)
      gl.uniform1f(uniforms.intensity, intensity)
      gl.uniform1f(uniforms.preset, presetIndex(current.formula))
      gl.uniform1f(uniforms.breath, breath)
      gl.uniform1f(uniforms.tempo, tempo === 'pulse' ? 1 : tempo === 'oscillate' ? 2 : 0)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
      canvas.dataset.renderer = 'webgl'
      canvas.dataset.limitation = ''
      canvas.dataset.clock = props.reducedMotion ? 'reduced-motion' : 'session'
      canvas.dataset.phase = phaseRef.current.phase.toFixed(3)
      canvas.dataset.motion = motion.toFixed(2)
      canvas.dataset.tempo = tempo
      canvas.dataset.intensity = intensity.toFixed(2)
      canvas.dataset.expand = (1 + (0.12 + 0.08 * intensity) * sample.envelope).toFixed(3)
      canvas.dataset.formula = current.formula
      canvas.dataset.geometry = current.geometry
    }

    const tick = () => {
      if (stopped || running) {
        return
      }
      running = true
      const step = () => {
        if (stopped) {
          running = false
          return
        }
        const props = propsRef.current
        const hidden = document.visibilityState === 'hidden'
        const animate = props.active && !hidden && !props.reducedMotion && props.prescription.cymatics.motion > 0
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
      if (document.visibilityState === 'visible') {
        tick()
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      stopped = true
      window.cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', onVisible)
      gl.deleteProgram(program)
      gl.deleteShader(vertex)
      gl.deleteShader(fragment)
      gl.deleteBuffer(buffer)
    }
  }, [prescription.cymatics.enabled, reducedMotion])

  useEffect(() => {
    if (prescription.cymatics.enabled) {
      pumpRef.current()
    }
  }, [
    active,
    prescription.cymatics.enabled,
    prescription.cymatics.formula,
    prescription.cymatics.geometry,
    prescription.cymatics.motion,
    prescription.cymatics.tempo,
    prescription.cymatics.opacity,
    prescription.cymatics.patternResponse,
    prescription.hexGrid.glyphBreathEnabled,
    prescription.hexGrid.glyphBreathCycleMs,
    reducedMotion,
  ])

  if (!prescription.cymatics.enabled) {
    return null
  }

  return <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" data-testid="prime-cymatics" />
}
