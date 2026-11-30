import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { proposedCatalog } from './proposedCatalog.js'
import { FULL_CATALOG_TARGET } from './manifest.js'
import {
  MOTIFS,
  certifyV3,
  compareV3,
  designForV3,
  mirrorStrokes,
  pilotIdentities,
  planFor,
  rankMotifs,
  rotateStrokes,
  translateStrokes,
} from './foundryV3.js'
import { catalogIdentities, generateV3Pilot, publicationBucket, reconcilePublication, setLocalReview, type InventoryRow } from '../foundryV3Workspace.js'
import type { V2Identity } from './foundryV2.js'

const named = ['Ear Ease', 'Visioning', 'Plan Calm', 'Steady Income', 'Knee Ease', 'Memory Quiet']

function identity(name: string): V2Identity {
  const concept = proposedCatalog().find((entry) => entry.name === name)
  if (!concept) throw new Error(name)
  return {
    publicCode: concept.publicCode,
    name: concept.name,
    domain: concept.domain,
    category: concept.category,
    description: concept.description,
    keywords: [...concept.primaryKeywords, ...concept.synonyms],
  }
}

describe('foundry v3 semantic pilot', () => {
  it('changes the svg path when the primary motif changes', () => {
    const themes = named.map(identity)
    const designs = themes.map((entry) => designForV3(entry))
    expect(new Set(designs.map((entry) => entry.plan.motifId)).size).toBe(6)
    expect(new Set(designs.map((entry) => entry.plan.constructionId)).size).toBe(6)
    for (const entry of designs) {
      expect(entry.plan.motifId).toBe(entry.plan.constructionId)
      expect(entry.svg).toContain(entry.plan.motifId === 'auditory-spiral' ? '<path' : '<path')
      expect(entry.plan.semanticConnected).toBe(true)
    }
    const ear = identity('Ear Ease')
    const spiral = designForV3(ear, 'auditory-spiral')
    const horizon = designForV3(ear, 'opening-horizon')
    expect(spiral.plan.motifId).toBe('auditory-spiral')
    expect(horizon.plan.constructionId).toBe('opening-horizon')
    expect(spiral.strokes.length).not.toBe(horizon.strokes.length)
    const sameShape = compareV3(
      { code: 'spiral', strokes: spiral.strokes, family: spiral.plan.family },
      { code: 'horizon', strokes: horizon.strokes, family: horizon.plan.family },
    )
    expect(sameShape.strong).toBe(false)
    expect(spiral.svg).not.toBe(horizon.svg)
  })

  it('keeps the named assumptions on their semantic constructions', () => {
    expect(planFor(identity('Ear Ease')).motifId).toBe('auditory-spiral')
    expect(planFor(identity('Visioning')).motifId).toBe('opening-horizon')
    expect(planFor(identity('Plan Calm')).motifId).toBe('ordered-paths')
    expect(planFor(identity('Steady Income')).motifId).toBe('supported-intervals')
    expect(planFor(identity('Knee Ease')).motifId).toBe('hinge')
    expect(planFor(identity('Memory Quiet')).motifId).toBe('quiet-chamber')
    expect(planFor(identity('Ear Ease')).family).not.toBe('organic')
  })

  it('flags a motif that does not connect to the assumption', () => {
    const ear = identity('Ear Ease')
    const disconnected = planFor(ear, 'rooted-tree')
    expect(disconnected.semanticConnected).toBe(false)
    const candidate = certifyV3([ear]).find((entry) => entry.code === ear.publicCode)
    expect(candidate?.gates.semantic).toBe('connected')
    const forced = designForV3(ear, 'rooted-tree')
    expect(forced.plan.semanticConnected).toBe(false)
  })

  it('detects translated, rotated, and mirrored duplicates without equating different motifs', () => {
    const tree = designForV3(identity('Steady Income'), 'rooted-tree')
    const income = designForV3(identity('Steady Income'))
    const same = {
      code: tree.code,
      strokes: tree.strokes,
      family: tree.plan.family,
    }
    expect(compareV3(same, { ...same, strokes: translateStrokes(tree.strokes, 30, -20) }).strong).toBe(true)
    expect(compareV3(same, { ...same, strokes: rotateStrokes(tree.strokes) }).strong).toBe(true)
    expect(compareV3(same, { ...same, strokes: mirrorStrokes(tree.strokes) }).strong).toBe(true)
    const different = compareV3(same, { code: income.code, strokes: income.strokes, family: income.plan.family })
    expect(different.strong).toBe(false)
    expect(different.shape).toBeLessThan(0.72)
  })

  it('does not treat a coarse shared footprint as a duplicate', () => {
    const left = designForV3(identity('Visioning'), 'opening-horizon')
    const right = designForV3(identity('Visioning'), 'breath-wave')
    const report = compareV3(
      { code: 'horizon', strokes: left.strokes, family: left.plan.family },
      { code: 'wave', strokes: right.strokes, family: right.plan.family },
    )
    expect(report.strong).toBe(false)
    expect(report.shape).toBeLessThan(0.9)
  })

  it('reports four gates and does not publish a bounded retry', () => {
    const source = catalogIdentities()
    const first = source[0]!
    const doubled = certifyV3([first, first])
    expect(doubled[1]?.svg).not.toBe(doubled[0]?.svg)
    expect(doubled[1]?.motifId).not.toBe(doubled[0]?.motifId)
    expect(doubled[1]?.gates.uniqueness).toBe('distinct')
    expect(compareV3(
      { code: doubled[0]!.code, strokes: designForV3(first).strokes, family: doubled[0]!.family },
      { code: doubled[0]!.code, strokes: designForV3(first).strokes, family: doubled[0]!.family },
    ).strong).toBe(true)
    expect(doubled[0]?.gates.technical).toBe('valid')
    expect(doubled[0]?.svg).toContain('viewBox="0 0 1024 1024"')
    expect(doubled[0]?.svg).not.toMatch(/fill="#/)
    for (const width of doubled[0]!.svg.matchAll(/stroke-width="([0-9.]+)"/g)) {
      expect(Number(width[1])).toBeGreaterThanOrEqual(7.5)
      expect(Number(width[1])).toBeLessThanOrEqual(18)
    }
  })

  it('prepares only the 48-sigil local pilot and keeps acceptance out of the database', () => {
    const dir = mkdtempSync(join(tmpdir(), 'foundry-v3-'))
    const report = generateV3Pilot(dir, catalogIdentities(), [
      row('P-BREATH-001', 'published', null, 1, 1, 0, false, null),
      row('P-VITALITY-001', 'published', 1, 2, 1, 1, false, true),
    ])
    expect(report.generated).toBe(48)
    expect(report.publishedByThisRun).toBe(0)
    expect(report.databaseWrites).toBe(0)
    const gallery = readFileSync(join(dir, 'gallery.html'), 'utf8')
    expect(gallery.match(/<img /g)).toHaveLength(48)
    expect(pilotIdentities(catalogIdentities())).toHaveLength(48)
    const refused = setLocalReview(dir, report.motifs[0]!.code, 'accepted_for_review', false)
    expect(refused.wrote).toBe(false)
    expect(refused.database).toBe('not_written')
    const accepted = setLocalReview(dir, report.motifs[0]!.code, 'accepted_for_review', true)
    expect(accepted.wrote).toBe(true)
    expect(accepted.database).toBe('not_written')
    const source = readFileSync(new URL('../foundryV3Workspace.ts', import.meta.url), 'utf8')
    expect(source).not.toContain('appendAssetVersion')
    expect(source).not.toContain('persistArtworkVersion')
    expect(source).not.toContain('acceptV2Candidate')
    expect(MOTIFS.length).toBeGreaterThan(12)
    expect(proposedCatalog()).toHaveLength(FULL_CATALOG_TARGET)
  })

  it('reconciles publication rows into exclusive buckets', () => {
    const rows = [
      row('P-BREATH-001', 'published', null, 1, 1, 0, false, null),
      row('P-VITALITY-001', 'published', 1, 2, 1, 1, false, true),
      row('E-PEACE-001', 'published', 1, 1, 0, 1, true, true),
      row('M-CLARITY-001', 'draft', null, 1, 1, 0, false, null),
      row('C-NEW-001', 'draft', null, 0, 0, 0, false, null),
    ]
    const report = reconcilePublication(rows)
    expect(report.exclusiveSum).toBe(5)
    expect(report.exclusiveCounts.published_with_artwork).toBe(2)
    expect(report.exclusiveCounts.published_missing_pointer).toBe(1)
    expect(report.exclusiveCounts.unpublished_with_artwork).toBe(1)
    expect(report.exclusiveCounts.unpublished_without_artwork).toBe(1)
    expect(publicationBucket(rows[0]!)).toBe('published_missing_pointer')
    expect(report.breath.recommendation).toContain('must not be published')
    expect(rankMotifs(identity('Good Name'))[0]?.motif.id).toBe('balanced-inscription')
  })
})

function row(code: string, status: string, published: number | null, assets: number, pending: number, approved: number, codes: boolean, pointer: boolean | null): InventoryRow {
  return {
    public_code: code,
    name: code,
    domain: 'physical',
    status,
    published_version: published,
    asset_count: assets,
    pending_versions: pending,
    approved_versions: approved,
    codes_applied: codes,
    pointer_matches: pointer,
  }
}
