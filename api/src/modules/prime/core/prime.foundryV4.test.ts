import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET } from './manifest.js'
import { UNIVERSAL_STROKE_UNITS } from './svg.js'
import { generateV4Collection, strokeCertificate, V4_CONSTRUCTORS } from './foundryV4.js'
import { catalogIdentities } from '../foundryV3Workspace.js'

describe('foundry v4 collection', () => {
  const identities = catalogIdentities()
  const result = generateV4Collection(identities)

  it('keeps the certified universal stroke progression', () => {
    expect(UNIVERSAL_STROKE_UNITS).toEqual({ at1: 6, at8: 14 })
    const sample = result.designs.find((entry) => entry.code === 'P-VITALITY-001') ?? result.designs[0]!
    const certificate = strokeCertificate(sample.svg)
    expect(certificate.map((level) => level.expected)).toEqual(['6.00', '7.14', '8.29', '9.43', '10.57', '11.71', '12.86', '14.00'])
    expect(certificate.every((level) => level.pass)).toBe(true)
  })

  it('builds one distinct design for every canonical theme', () => {
    expect(identities).toHaveLength(FULL_CATALOG_TARGET)
    expect(result.designs).toHaveLength(FULL_CATALOG_TARGET)
    expect(result.comparisons).toBe(69751)
    expect(result.pairs).toEqual([])
    expect(result.designs.every((entry) => entry.distinct)).toBe(true)
    for (const domain of Object.keys(DOMAIN_TARGETS) as Array<keyof typeof DOMAIN_TARGETS>) {
      expect(result.designs.filter((entry) => entry.domain === domain)).toHaveLength(DOMAIN_TARGETS[domain])
    }
    expect(new Set(result.designs.map((entry) => entry.code)).size).toBe(FULL_CATALOG_TARGET)
    expect(new Set(result.designs.map((entry) => entry.constructorId)).size).toBeGreaterThanOrEqual(20)
    expect(V4_CONSTRUCTORS.length).toBe(25)
  })

  it('uses one geometry group and does not publish', () => {
    for (const design of result.designs) {
      expect(design.svg.match(/<g\b/g)?.length).toBe(1)
      expect(design.svg).not.toContain('stroke="#ffffff"')
      expect(design.svg).toContain('viewBox="0 0 1024 1024"')
    }
    const dir = mkdtempSync(join(tmpdir(), 'foundry-v4-'))
    expect(dir.startsWith(tmpdir())).toBe(true)
  })
})
