import { describe, expect, it } from 'vitest'
import { isPrimeEnabled, assertLocalAssetDriver } from './access.js'
import { outlinePx } from './amplification.js'
import { composePrescription } from './agent.js'
import { PILOT_SIGILS, renderPilotLibrary } from './catalog.js'
import { elapsedMs } from './clock.js'
import { assertPrimeDevTarget, PRODUCTION_BRANCH_ID } from '../foundryPersistence.js'
import { FIBONACCI_CYCLE_SECONDS, FIBONACCI_FORWARD, fibonacciFieldTop, fibonacciSchedule, locateFibonacciPass } from './fibonacci.js'
import { buildHexLattice, glyphFit, hexCenter, hexNeighborSpacing } from './hex.js'
import { bassShelfDb, clampUnit, CYMATIC_GAIN_MAX, formulaFrequencies, resolveSpatialMode } from './audio.js'
import { cancelPending, completeJob, enqueueIdempotent, foundryJobKey, pausePending, type FoundryJob } from './jobs.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET, validateFullCatalogCounts, validateSigilManifest } from './manifest.js'
import { spectralColorAt } from './palette.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { cosineSimilarity, retrieveSigils } from './retrieval.js'
import { playlistIndex } from './rotation.js'
import { sanitizeSigilSvg } from './svg.js'

describe('prime access', () => {
  it('stays off unless explicitly enabled', () => {
    expect(isPrimeEnabled({ PRIME_ENABLED: 'false' })).toBe(false)
    expect(isPrimeEnabled({ NODE_ENV: 'production', PRIME_ENABLED: 'true' })).toBe(false)
    expect(
      isPrimeEnabled({
        NODE_ENV: 'production',
        PRIME_ENABLED: 'true',
        PRIME_ALLOW_PRODUCTION: 'true',
      }),
    ).toBe(true)
  })

  it('refuses the local asset driver in production', () => {
    expect(() => assertLocalAssetDriver('production')).toThrow(/development-only/)
  })
})

describe('prime timing', () => {
  it('keeps elapsed time independent of pause accumulation', () => {
    expect(elapsedMs(5_000, 1_000, 500)).toBe(3_500)
  })

  it('rotates playlists from elapsed time', () => {
    expect(playlistIndex(0, 30, 2)).toBe(0)
    expect(playlistIndex(30_000, 30, 2)).toBe(1)
    expect(playlistIndex(60_000, 30, 2)).toBe(0)
  })

  it('maps amplification levels to 3 through 10 px', () => {
    expect(outlinePx(1)).toBe(3)
    expect(outlinePx(8)).toBe(10)
  })
})

describe('fibonacci field', () => {
  it('uses a 1216 second cycle and both leading one-second passes', () => {
    expect(FIBONACCI_FORWARD.slice(0, 2)).toEqual([1, 1])
    expect(FIBONACCI_CYCLE_SECONDS).toBe(1216)
    const schedule = fibonacciSchedule()
    expect(schedule).toHaveLength(46)
    expect(schedule.slice(0, 4).map((pass) => `${pass.duration} ${pass.direction}`)).toEqual([
      '1 down',
      '1 up',
      '1 down',
      '1 up',
    ])
    expect(schedule[22]?.duration).toBe(144)
    expect(schedule[23]?.direction).toBe('up')
    expect(schedule[24]).toMatchObject({ duration: 89, direction: 'down' })
  })

  it('keeps every pass fully outside the viewport at both edges', () => {
    const schedule = fibonacciSchedule()
    const sum = schedule.reduce((total, pass) => total + pass.duration, 0)
    expect(sum).toBe(1216)
    expect(sum).not.toBe(1506)
    expect(FIBONACCI_FORWARD.slice(0, 2)).toEqual([1, 1])
    expect(FIBONACCI_FORWARD.filter((value) => value === 144)).toHaveLength(1)
    expect(schedule.slice(0, 4).every((pass) => pass.duration === 1)).toBe(true)
    expect(schedule.filter((pass) => pass.duration === 144)).toHaveLength(2)

    for (const pass of schedule) {
      const down = pass.direction === 'down'
      const entry = fibonacciFieldTop({
        progress: 0,
        direction: pass.direction,
        viewportHeight: 100,
        fieldHeight: 20,
      })
      const exit = fibonacciFieldTop({
        progress: 1,
        direction: pass.direction,
        viewportHeight: 100,
        fieldHeight: 20,
      })
      expect(entry).toBe(down ? -20 : 100)
      expect(exit).toBe(down ? 100 : -20)
    }
  })
})

describe('hex grid', () => {
  it('spaces neighbors by size times sqrt(3)', () => {
    const size = 50
    const origin = hexCenter(0, 0, size)
    const neighbor = hexCenter(1, 0, size)
    const distance = Math.hypot(neighbor.x - origin.x, neighbor.y - origin.y)
    expect(distance).toBeCloseTo(hexNeighborSpacing(size))
  })

  it('fits glyphs inside the cell without stretching one axis differently', () => {
    const fitted = glyphFit(200, 100, 80)
    expect(fitted.width / fitted.height).toBeCloseTo(2)
    const cells = buildHexLattice(400, 300, 48)
    expect(cells.length).toBeGreaterThan(0)
    expect(cells.length).toBeLessThanOrEqual(160)
  })
})

describe('spectral palette and audio caps', () => {
  it('lets two layers differ while sharing a palette', () => {
    const shared = { palette: ['white', 'gold'] as const, index: 0, elapsedMs: 1000, transitionMs: 4000 }
    const hex = spectralColorAt({ ...shared, layerSalt: 0 })
    const bubbles = spectralColorAt({ ...shared, layerSalt: 3 })
    expect(hex.css).not.toBe(bubbles.css)
  })

  it('rejects over-cap gain and keeps bass at or above 40 Hz', () => {
    expect(clampUnit(2, CYMATIC_GAIN_MAX)).toBe(CYMATIC_GAIN_MAX)
    expect(formulaFrequencies('demo-warm').bass).toBeGreaterThanOrEqual(40)
    expect(resolveSpatialMode('headphones', 'hrtf', false)).toBe('stereo')
    expect(resolveSpatialMode('headphones', 'hrtf', true)).toBe('hrtf')
    expect(resolveSpatialMode('surround-subwoofer', 'hrtf', true)).toBe('stereo')
    expect(bassShelfDb('surround-subwoofer')).toBe(3)
  })
})

describe('prescription and agent', () => {
  it('accepts the default prescription and rejects bad gain', () => {
    const prescription = createDefaultPrescription()
    expect(primePrescriptionSchema.parse(prescription).rotationSeconds).toBe(30)
    const broken = { ...prescription, audio: { ...prescription.audio, cymaticGain: 4 } }
    expect(primePrescriptionSchema.safeParse(broken).success).toBe(false)
  })

  it('does not invent sigils for an unmatched intention', () => {
    const result = composePrescription({
      intention: 'zzzz unmatched quartz beetle',
      durationMinutes: 15,
      rotationSeconds: 15,
      intensity: 4,
      cymatics: true,
      audioMode: 'cymatics',
    })
    const codes = new Set(PILOT_SIGILS.map((sigil) => sigil.publicCode))
    for (const playlist of Object.values(result.prescription?.playlists ?? {})) {
      for (const item of playlist) {
        expect(codes.has(item.sigilCode)).toBe(true)
      }
    }
  })
})

describe('sigil foundry', () => {
  it('renders 12 safe pilot sigils', () => {
    const rendered = renderPilotLibrary()
    expect(rendered).toHaveLength(12)
    expect(validateSigilManifest(PILOT_SIGILS)).toEqual([])
    for (const entry of rendered) {
      expect(sanitizeSigilSvg(entry.svg).ok).toBe(true)
      expect(sanitizeSigilSvg(`${entry.svg}<script></script>`).ok).toBe(false)
    }
  })

  it('keeps the 374-name catalog closed', () => {
    expect(Object.values(DOMAIN_TARGETS).reduce((sum, count) => sum + count, 0)).toBe(FULL_CATALOG_TARGET)
    expect(validateFullCatalogCounts(PILOT_SIGILS).some((issue) => issue.code === 'catalog')).toBe(true)
  })

  it('retrieves published sigils and explains the match', () => {
    const hits = retrieveSigils(PILOT_SIGILS, {
      intention: 'I want confidence, financial stability, happiness, and physical energy',
      threshold: 0.1,
      limits: { physical: 1, emotional: 1, mental: 1, causal: 1 },
    })
    expect(hits.every((hit) => hit.status === 'published')).toBe(true)
    expect(new Set(hits.map((hit) => hit.domain)).size).toBeGreaterThan(1)
    expect(hits[0]?.explanation.length).toBeGreaterThan(0)
    expect(cosineSimilarity([1, 0], [1, 0])).toBe(1)
  })

  it('does not duplicate a completed job key', () => {
    const job: FoundryJob = {
      id: '1',
      idempotencyKey: foundryJobKey('P-HEART-001', 1, 'generate'),
      sigilCode: 'P-HEART-001',
      operation: 'generate',
      status: 'completed',
      attempts: 1,
      lastError: null,
    }
    expect(enqueueIdempotent([job], { ...job, id: '2' })).toHaveLength(1)
    expect(completeJob({ ...job, status: 'running' }).status).toBe('completed')
    expect(pausePending([{ ...job, status: 'pending' }])[0]?.status).toBe('paused')
    expect(cancelPending([{ ...job, status: 'paused' }])[0]?.status).toBe('cancelled')
  })

  it('refuses foundry persistence unless the database is prime-dev', () => {
    expect(() =>
      assertPrimeDevTarget({
        nodeEnv: 'development',
        primeEnabled: true,
        targetName: 'prime-dev',
        branchId: 'br-ancient-field-akraf912',
      }),
    ).not.toThrow()
    expect(() =>
      assertPrimeDevTarget({
        nodeEnv: 'production',
        primeEnabled: true,
        targetName: 'prime-dev',
        branchId: 'br-ancient-field-akraf912',
      }),
    ).toThrow(/production/)
    expect(() =>
      assertPrimeDevTarget({
        nodeEnv: 'development',
        primeEnabled: true,
        targetName: 'production',
        branchId: PRODUCTION_BRANCH_ID,
      }),
    ).toThrow(/prime-dev|production/)
  })
})
