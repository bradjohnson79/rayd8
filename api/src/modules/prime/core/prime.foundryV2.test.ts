import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { proposedCatalog } from './proposedCatalog.js'
import { FULL_CATALOG_TARGET } from './manifest.js'
import { certifyCollection, contactSheet, designFor, legibility, MAX_ATTEMPTS, radialSymmetry, selectPilot, tooSimilar, V2_FAMILIES, type V2Identity } from './foundryV2.js'
import { acceptV2Candidate, auditFoundryCatalog, generateV2Preview } from '../foundryV2Workspace.js'
import { listFoundrySigils } from '../foundryState.js'

const sample = {
  publicCode: 'P-HEART-001',
  name: 'Heart Rhythm',
  domain: 'physical',
  category: 'circulation',
  description: 'A steady pulse through the chambers.',
  keywords: ['heart', 'pulse'],
}

describe('foundry v2 previews', () => {
  it('repeats the same design for the same sigil', () => {
    const first = designFor(sample, 0)
    const second = designFor(sample, 0)
    expect(second.svg).toBe(first.svg)
    expect(first.svg).not.toContain('fill="#')
    expect(V2_FAMILIES).toHaveLength(12)
    expect(tooSimilar(first.strokes, first.strokes)).toBe(true)
  })

  it('keeps previews out of the draft workflow until accept is confirmed', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'foundry-v2-'))
    const source = proposedCatalog().slice(0, 24).map((concept) => ({
      publicCode: concept.publicCode,
      name: concept.name,
      domain: concept.domain,
      category: concept.category,
      description: concept.description,
      keywords: concept.primaryKeywords,
    }))
    const summary = generateV2Preview(dir, source)
    expect(summary.generated).toBe(24)
    expect(summary.publishedByThisRun).toBe(0)
    expect(summary.invalid).toBe(0)
    expect(summary.blank).toBe(0)
    const refused = await acceptV2Candidate(source[0]!.publicCode, false)
    expect(refused.ok).toBe(false)
    expect(refused.needsConfirmation).toBe(true)
    expect(refused.wrote).toBe(false)
  })

  it('reports the code catalog against the manifest without creating concepts', () => {
    const audit = auditFoundryCatalog(null)
    expect(audit.manifestTarget).toBe(FULL_CATALOG_TARGET)
    expect(audit.codeCatalog).toBe(proposedCatalog().length)
    expect(audit.duplicateCodes).toEqual([])
  })

  it('keeps each geometric family on its own construction', () => {
    const designs = V2_FAMILIES.map((family) => designFor(sample, 0, family))
    const mandala = designs.find((design) => design.family === 'mandala')!
    expect(radialSymmetry(mandala.strokes)).toBeGreaterThan(0.65)
    for (const family of ['organic', 'crystalline', 'neural', 'calligraphic', 'labyrinth'] as const) {
      expect(radialSymmetry(designFor(sample, 0, family).strokes)).toBeLessThan(0.58)
    }
    const paths = new Set(designs.map((design) => design.svg))
    expect(paths.size).toBe(12)
  })

  it('renders a thin transparent viewBox and stops after a bounded retry', () => {
    const design = designFor(sample, 0)
    expect(design.svg).toContain('viewBox="0 0 1024 1024"')
    expect(design.svg).not.toMatch(/fill="#/)
    expect(design.strokes.every((entry) => entry.width >= 2.5 && entry.width <= 6)).toBe(true)
    expect(legibility(design.strokes).clipped).toBe(false)
    const identities = proposedCatalog().slice(0, 2).map(toIdentity)
    const doubled = certifyCollection([identities[0]!, identities[0]!])
    expect(doubled[0]?.svg).not.toBe(doubled[1]?.svg)
    expect(doubled[1]!.attempt).toBeGreaterThan(0)
    expect(doubled[1]!.attempt).toBeLessThan(MAX_ATTEMPTS)
    expect(tooSimilar(designFor(sample, 0).strokes, designFor(sample, 0).strokes)).toBe(true)
  })

  it('saves an accepted preview as an unpublished draft and leaves Codes Applied false', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'foundry-v2-accept-'))
    const source = [toIdentity(proposedCatalog().find((concept) => concept.publicCode === 'P-BREATH-009')!)]
    generateV2Preview(dir, source)
    const accepted = await acceptV2Candidate('P-BREATH-009', true)
    expect(accepted.ok).toBe(true)
    expect(accepted.wrote).toBe(true)
    const stored = listFoundrySigils().find((entry) => entry.publicCode === 'P-BREATH-009')
    expect(stored?.status).not.toBe('published')
    expect(stored?.versions.at(-1)?.codesApplied).toBe(false)
  })

  it('builds a 48-sigil pilot with four of each family and no strong duplicate', () => {
    const identities = proposedCatalog().map(toIdentity)
    const picks = selectPilot(identities)
    expect(picks).toHaveLength(48)
    for (const family of V2_FAMILIES) {
      expect(picks.filter((pick) => pick.family === family)).toHaveLength(4)
    }
    const forced = new Map(picks.map((pick) => [pick.identity.publicCode, pick.family]))
    const pilot = certifyCollection(picks.map((pick) => pick.identity), (identity) => forced.get(identity.publicCode)!)
    expect(pilot.every((entry) => !entry.invalid && !entry.blank && !entry.clipped && entry.legible)).toBe(true)
    expect(pilot.filter((entry) => !entry.distinct)).toEqual([])
    expect(new Set(pilot.map((entry) => entry.code)).size).toBe(48)
    const sheet = contactSheet(pilot)
    expect(sheet.match(/<img /g)).toHaveLength(48)
    expect(new Set(pilot.map((entry) => entry.name)).size).toBe(48)
  })
})

function toIdentity(concept: ReturnType<typeof proposedCatalog>[number]): V2Identity {
  return {
    publicCode: concept.publicCode,
    name: concept.name,
    domain: concept.domain,
    category: concept.category,
    description: concept.description,
    keywords: [...concept.primaryKeywords, ...concept.synonyms],
  }
}
