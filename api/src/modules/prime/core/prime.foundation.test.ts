import { describe, expect, it } from 'vitest'
import { isPrimeEnabled, assertLocalAssetDriver, primePlanAllowed } from './access.js'
import { outlinePx } from './amplification.js'
import { composePrescription } from './agent.js'
import { PILOT_SIGILS, publishedPilotSigils, renderPilotLibrary } from './catalog.js'
import { elapsedMs } from './clock.js'
import { assertPrimeDevTarget, PRODUCTION_BRANCH_ID } from '../foundryPersistence.js'
import { developmentWriteAllowed, missingSigilCodes, primeDevWriteAllowed, PRIME_DEV_BRANCH_ID, readBranchId } from '../primeDevGuard.js'
import { FIBONACCI_CYCLE_SECONDS, FIBONACCI_FORWARD, fibonacciFieldTop, fibonacciSchedule, locateFibonacciPass } from './fibonacci.js'
import { buildHexLattice, glyphFit, hexCenter, hexNeighborSpacing, hexRadiusFromWidth, pointInHex, responsiveHexWidth } from './hex.js'
import { bassShelfDb, clampUnit, CYMATIC_GAIN_MAX, formulaFrequencies, resolveSpatialMode } from './audio.js'
import { cancelPending, completeJob, enqueueIdempotent, foundryJobKey, pausePending, type FoundryJob } from './jobs.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET, validateFullCatalogCounts, validateSigilManifest } from './manifest.js'
import { spectralColorAt } from './palette.js'
import { createDefaultPrescription, primePrescriptionSchema } from './prescription.js'
import { cosineSimilarity, retrieveSigils } from './retrieval.js'
import { playlistIndex } from './rotation.js'
import { amplificationFromOutlinePx, contourUnits, renderContouredSigil, sanitizeSigilSvg, scoreSigilSvg, universalStrokeUnits } from './svg.js'
import { readFileSync, readdirSync } from 'node:fs'
import { createHash } from 'node:crypto'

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

  it('keeps member Prime routes open while Foundry stays closed', () => {
    const member = readFileSync(new URL('../../../routes/prime.ts', import.meta.url), 'utf8')
    const foundry = readFileSync(new URL('../../../routes/admin/primeFoundry.ts', import.meta.url), 'utf8')
    const server = readFileSync(new URL('../../../server.ts', import.meta.url), 'utf8')
    expect(member).not.toContain('rejectPrimeDisabled')
    expect(member).toContain("RAYD8 Prime is included with RAYD8 Amrita.")
    expect(member).toContain('Candidate sigils are not available.')
    expect(foundry).toContain('rejectPrimeDisabled')
    expect(server).toContain('if (isPrimeEnabled(env))')
  })

  it('includes Prime with Amrita and not with REGEN', () => {
    expect(primePlanAllowed('amrita', 'member')).toBe(true)
    expect(primePlanAllowed('regen', 'member')).toBe(false)
    expect(primePlanAllowed('free', 'member')).toBe(false)
    expect(primePlanAllowed('premium', 'member')).toBe(false)
    expect(primePlanAllowed('regen', 'admin')).toBe(true)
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
    const radius = hexRadiusFromWidth(64)
    const fitted = glyphFit(170, 85, radius)
    expect(fitted.width / fitted.height).toBeCloseTo(2)
    expect(fitted.width).toBeLessThanOrEqual(64)
    expect(fitted.width).toBeGreaterThan(45)
    expect(fitted.height).toBeLessThanOrEqual(radius)
    expect(responsiveHexWidth(64, 1280)).toBe(64)
    expect(responsiveHexWidth(64, 700)).toBe(64)
    expect(responsiveHexWidth(175, 390)).toBeLessThan(175)
    const cells = buildHexLattice(400, 300, 48)
    expect(cells.length).toBeGreaterThan(0)
    expect(cells.length).toBeLessThanOrEqual(1000)
    const stageWidth = 1000
    const stageHeight = 700
    const filled = buildHexLattice(stageWidth, stageHeight, radius)
    expect(filled.some((cell) => cell.x > 0 && cell.x < 64 && cell.y > 0 && cell.y < radius * 2)).toBe(true)
    expect(filled.some((cell) => cell.x < 0 || cell.y < 0)).toBe(true)
    for (let y = 0; y <= stageHeight; y += 24) {
      for (let x = 0; x <= stageWidth; x += 24) {
        expect(filled.some((cell) => pointInHex(x, y, cell.x, cell.y, radius))).toBe(true)
      }
    }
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
    expect(prescription.homunculus.faces.male.frame).toEqual({ left: 41.5, top: 3.4, size: 17 })
    expect(prescription.homunculus.faces.female.frame).toEqual({ left: 41, top: 3.2, size: 17.2 })
    const restored = primePrescriptionSchema.parse({
      ...prescription,
      homunculus: { avatar: 'female', scale: 1, offsetX: 0, offsetY: 0 },
    })
    expect(restored.homunculus.faces.female.frame.size).toBe(17.2)
    const placed = primePrescriptionSchema.parse({
      ...prescription,
      homunculus: {
        ...prescription.homunculus,
        faces: {
          male: { scale: 1, offsetX: 0, offsetY: 0, frame: { left: 39.2, top: 3.2, size: 21.3 } },
          female: { scale: 1, offsetX: 0, offsetY: 0, frame: { left: 39.3, top: 3, size: 21.1 } },
        },
      },
    })
    expect(placed.homunculus.faces.male.frame).toEqual({ left: 39.2, top: 3.2, size: 21.3 })
    expect(placed.homunculus.faces.female.frame).toEqual({ left: 39.3, top: 3, size: 21.1 })
    expect(primePrescriptionSchema.safeParse({ ...prescription, durationMinutes: 0 }).success).toBe(false)
    expect(primePrescriptionSchema.safeParse({ ...prescription, durationMinutes: 45 }).success).toBe(true)
    const published = new Set(publishedPilotSigils().map((sigil) => sigil.publicCode))
    for (const playlist of Object.values(prescription.playlists)) {
      for (const item of playlist) {
        expect(published.has(item.sigilCode)).toBe(true)
      }
    }
    expect(missingSigilCodes(prescription, published)).toEqual([])
    expect(missingSigilCodes(prescription, new Set())).toContain('P-VITALITY-001')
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
  it('normalizes every sigil to one amplification stroke without rewriting the masters', () => {
    const masterPaths = PILOT_SIGILS.map(
      (sigil) => new URL(`../../../../../web/public/prime/sigils/${sigil.publicCode}.svg`, import.meta.url),
    )
    const before = masterPaths.map((path) => createHash('sha256').update(readFileSync(path)).digest('hex'))
    const rendered = renderPilotLibrary()
    const thinSource = rendered[0]!.svg.replace(/stroke-width="[0-9.]+"/g, 'stroke-width="8"')
    const levels = [1, 2, 4, 6, 8]

    for (const level of levels) {
      const expected = universalStrokeUnits(level).toFixed(2)
      const widths = new Set<string>()
      for (const entry of rendered) {
        const contoured = renderContouredSigil(entry.svg, level + 2)
        expect(contoured.match(/<g\b/g)?.length).toBe(1)
        expect(contoured).not.toContain('stroke-width="48"')
        expect(contoured).not.toContain('stroke="#ffffff"')
        expect(contoured).not.toMatch(/fill="#ffffff"|fill="white"/i)
        expect(sanitizeSigilSvg(contoured).ok).toBe(true)
        const found = [...contoured.matchAll(/stroke-width="([0-9.]+)"/g)].map((match) => match[1])
        expect(found.length).toBeGreaterThan(0)
        expect(new Set(found)).toEqual(new Set([expected]))
        widths.add(expected)
      }
      const fromThin = [...renderContouredSigil(thinSource, level + 2).matchAll(/stroke-width="([0-9.]+)"/g)].map((match) => match[1])
      expect(new Set(fromThin)).toEqual(new Set([expected]))
      expect(widths.size).toBe(1)
    }

    expect(universalStrokeUnits(4)).toBeGreaterThan(universalStrokeUnits(1))
    expect(universalStrokeUnits(8)).toBeGreaterThan(universalStrokeUnits(4))
    expect(Math.abs(universalStrokeUnits(4) - universalStrokeUnits(1)) / universalStrokeUnits(4)).toBeGreaterThan(0.1)
    const spread = Math.abs(universalStrokeUnits(4) - Number(renderContouredSigil(thinSource, 6).match(/stroke-width="([0-9.]+)"/)?.[1]))
    expect(spread / universalStrokeUnits(4)).toBeLessThanOrEqual(0.1)
    expect(amplificationFromOutlinePx(3)).toBe(1)
    expect(amplificationFromOutlinePx(10)).toBe(8)
    expect(contourUnits(3)).toBeLessThan(contourUnits(10))
    const after = masterPaths.map((path) => createHash('sha256').update(readFileSync(path)).digest('hex'))
    expect(after).toEqual(before)
  })

  it('classifies published svg files without rewriting them', () => {
    const directory = new URL('../../../../../web/public/prime/sigils/', import.meta.url)
    const names = readdirSync(directory).filter((name) => name.endsWith('.svg'))
    const before = names.map((name) => createHash('sha256').update(readFileSync(new URL(name, directory))).digest('hex'))
    const scores = names.map((name) => scoreSigilSvg(readFileSync(new URL(name, directory), 'utf8')))
    expect(names.length).toBeGreaterThanOrEqual(12)
    expect(scores.filter((score) => score.sourceThick).length).toBeGreaterThan(0)
    expect(scores.length).toBe(names.length)
    const after = names.map((name) => createHash('sha256').update(readFileSync(new URL(name, directory))).digest('hex'))
    expect(after).toEqual(before)
  })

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

  it('refuses saved-session writes unless the connected branch is prime-dev', () => {
    expect(primeDevWriteAllowed({ nodeEnv: 'development', primeEnabled: true, branchId: PRIME_DEV_BRANCH_ID })).toBe(true)
    expect(primeDevWriteAllowed({ nodeEnv: 'production', primeEnabled: true, branchId: PRIME_DEV_BRANCH_ID })).toBe(false)
    expect(primeDevWriteAllowed({ nodeEnv: 'development', primeEnabled: true, branchId: PRODUCTION_BRANCH_ID })).toBe(false)
    expect(primeDevWriteAllowed({ nodeEnv: 'development', primeEnabled: false, branchId: PRIME_DEV_BRANCH_ID })).toBe(false)
    expect(readBranchId([{ branch_id: PRIME_DEV_BRANCH_ID }])).toBe(PRIME_DEV_BRANCH_ID)
    expect(readBranchId([{ branch_id: null }])).toBeNull()
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: PRIME_DEV_BRANCH_ID, localDatabase: false })).toBe(true)
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: PRODUCTION_BRANCH_ID, localDatabase: false })).toBe(false)
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: null, localDatabase: false })).toBe(false)
    expect(developmentWriteAllowed({ nodeEnv: 'production', branchId: PRODUCTION_BRANCH_ID, localDatabase: false })).toBe(true)
  })
})
