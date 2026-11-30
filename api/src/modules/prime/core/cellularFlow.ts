export type FlowIntensity = 'subtle' | 'balanced' | 'active'

/** Set this to true to mount the floating cellular-flow rings again. */
export const PRIME_CELLULAR_FLOW_ENABLED = false

export function shouldMountCellularFlow(prescriptionEnabled: boolean, flag: boolean = PRIME_CELLULAR_FLOW_ENABLED) {
  return flag === true && prescriptionEnabled === true
}

export function cellularTravelSeconds(intensity: FlowIntensity) {
  if (intensity === 'subtle') return 20
  if (intensity === 'active') return 8
  return 12
}

/** Shared drift is zero at both ends of a Fibonacci pass, including the cycle seam. */
export function cellularCurrent(progress: number, direction: 'down' | 'up') {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0))
  const swing = Math.sin(clamped * Math.PI)
  return (direction === 'down' ? 1 : -1) * swing * 28
}

export function cellularPosition(input: {
  index: number
  elapsedMs: number
  width: number
  height: number
  progress: number
  direction: 'down' | 'up'
  intensity: FlowIntensity
}) {
  const margin = 24
  const height = Math.max(1, input.height)
  const width = Math.max(1, input.width)
  const span = height + margin * 2
  const index = Math.max(0, Math.floor(input.index))
  const own = (index * 17) % 5 < 2 ? 1 : -1
  const speedScale = 0.72 + ((index * 29) % 50) / 100
  const pixelsPerSecond = (span / cellularTravelSeconds(input.intensity)) * speedScale
  const phase = (((index * 97) % 1000) / 1000) * span
  const t = Math.max(0, Number.isFinite(input.elapsedMs) ? input.elapsedMs : 0) / 1000
  const nudge = cellularCurrent(input.progress, input.direction) * 0.35 * own
  const traveled = phase + t * pixelsPerSecond * own + nudge
  const wrapped = ((traveled % span) + span) % span
  const y = wrapped - margin
  const homeX = (((index * 53) % 100) / 100) * width
  const curvature = 0.01 + ((index * 13) % 20) / 2500
  const drift = 16 + ((index * 7) % 18)
  const x = homeX + Math.sin(y * curvature + index * 0.7) * drift
  return { x, y, direction: own > 0 ? 'down' as const : 'up' as const }
}
