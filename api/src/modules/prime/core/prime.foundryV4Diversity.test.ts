import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { writeDiversityWorkspace } from '../foundryV4DiversityWorkspace.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET } from './manifest.js'
import { UNIVERSAL_STROKE_UNITS } from './svg.js'
import { catalogIdentities } from '../foundryV3Workspace.js'
import {
  auditV4Directory,
  generateDiversityCollection,
  strokeReport,
  type DiversityResult,
} from './foundryV4Diversity.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '../../../../var')

describe('foundry diversity calibration', () => {
  it('detects repeated V4 constructions the silhouette gate accepted', () => {
    const audit = auditV4Directory(join(root, 'foundry-v4'))
    expect(audit.legacyUnresolved).toBe(0)
    expect(audit.withinConflicts).toBeGreaterThan(0)
    expect(audit.withinRate).toBeGreaterThan(audit.acrossRate)
    expect(audit.acrossRate).toBeLessThan(0.2)
  })
})

describe('foundry diversity collection', () => {
  let result: DiversityResult
  beforeAll(() => {
    result = generateDiversityCollection(catalogIdentities())
    const audit = auditV4Directory(join(root, 'foundry-v4'))
    writeDiversityWorkspace(join(root, 'foundry-v4-diversity'), result, audit)
  }, 240000)

  it('keeps the certified universal stroke and one accepted design per theme', () => {
    expect(UNIVERSAL_STROKE_UNITS).toEqual({ at1: 6, at8: 14 })
    expect(result.designs).toHaveLength(FULL_CATALOG_TARGET)
    expect(result.unresolved).toEqual([])
    expect(result.conflicts).toEqual([])
    expect(result.comparisons).toBe(69751)
    for (const domain of Object.keys(DOMAIN_TARGETS) as Array<keyof typeof DOMAIN_TARGETS>) {
      expect(result.designs.filter((entry) => entry.domain === domain)).toHaveLength(DOMAIN_TARGETS[domain])
    }
    expect(new Set(result.designs.map((entry) => entry.plan.signature)).size).toBe(FULL_CATALOG_TARGET)
    const primaries = new Map<string, number>()
    for (const design of result.designs) primaries.set(design.plan.dominant, (primaries.get(design.plan.dominant) ?? 0) + 1)
    expect(Math.max(...primaries.values())).toBeLessThanOrEqual(28)
  })

  it('draws one white centerline group at the source width', () => {
    for (const design of result.designs) {
      const report = strokeReport(design.svg)
      expect(report.pass).toBe(true)
      expect(report.groups).toBe(1)
      expect(report.filled).toBe(false)
      expect(design.svg).toContain('viewBox="0 0 1024 1024"')
      expect(design.svg).toContain('stroke-width="8"')
      expect(design.svg).toContain('stroke="#f4f7fb"')
      expect(design.svg).not.toContain('stroke="#ffffff"')
    }
  })
})
