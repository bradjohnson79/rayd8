import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { outlinePx } from './core/amplification.js'
import { proposedCatalog } from './core/proposedCatalog.js'
import { renderContouredSigil } from './core/svg.js'
import {
  REVIEW_STATUSES,
  certifyV3,
  designForV3,
  familyConcentration,
  motifById,
  pilotIdentities,
  rankMotifs,
  type ReviewStatus,
  type V3Candidate,
} from './core/foundryV3.js'
import type { V2Identity } from './core/foundryV2.js'

export const V3_PILOT_LIMIT = 48

export interface InventoryRow {
  public_code: string
  name: string
  domain: string
  status: string
  published_version: number | null
  asset_count: number
  pending_versions: number
  approved_versions: number
  codes_applied: boolean
  pointer_matches: boolean | null
}

export type PublicationBucket = 'published_with_artwork' | 'published_missing_pointer' | 'unpublished_with_artwork' | 'unpublished_without_artwork' | 'other'

export function publicationBucket(row: InventoryRow): PublicationBucket {
  const published = row.status === 'published'
  const pointer = row.pointer_matches === true
  if (published && pointer) return 'published_with_artwork'
  if (published && !pointer) return 'published_missing_pointer'
  if (!published && row.asset_count > 0) return 'unpublished_with_artwork'
  if (!published && row.asset_count === 0) return 'unpublished_without_artwork'
  return 'other'
}

export function reconcilePublication(rows: InventoryRow[]) {
  const buckets: Record<PublicationBucket, string[]> = {
    published_with_artwork: [],
    published_missing_pointer: [],
    unpublished_with_artwork: [],
    unpublished_without_artwork: [],
    other: [],
  }
  for (const row of rows) buckets[publicationBucket(row)].push(row.public_code)
  const counts = {
    published_with_artwork: buckets.published_with_artwork.length,
    published_missing_pointer: buckets.published_missing_pointer.length,
    unpublished_with_artwork: buckets.unpublished_with_artwork.length,
    unpublished_without_artwork: buckets.unpublished_without_artwork.length,
    other: buckets.other.length,
  }
  const breath = rows.find((row) => row.public_code === 'P-BREATH-001')
  const vitality = rows.find((row) => row.public_code === 'P-VITALITY-001')
  return {
    concepts: rows.length,
    exclusiveCounts: counts,
    exclusiveSum: Object.values(counts).reduce((sum, count) => sum + count, 0),
    draftConcepts: rows.filter((row) => row.status === 'draft').length,
    pendingReviewConcepts: rows.filter((row) => row.status === 'pending_review').length,
    approvedUnpublishedConcepts: rows.filter((row) => row.status === 'approved').length,
    pendingAssetVersions: rows.reduce((sum, row) => sum + row.pending_versions, 0),
    approvedAssetVersions: rows.reduce((sum, row) => sum + row.approved_versions, 0),
    codesAppliedConcepts: rows.filter((row) => row.codes_applied).map((row) => row.public_code),
    duplicateCodes: duplicateKeys(rows.map((row) => row.public_code)),
    duplicateNames: duplicateKeys(rows.map((row) => row.name.toLowerCase())),
    buckets,
    breath: {
      record: breath ?? null,
      recommendation: 'Leave P-BREATH-001 for manual review. It is marked published, the published-version pointer is empty, and the only asset is version 2 pending. No approved version is stored, so version 2 must not be published and the flag must not be rewritten in this pass.',
    },
    vitality: {
      record: vitality ?? null,
      expected: 'published_version 1 remains the approved version and version 2 remains pending',
    },
  }
}

function duplicateKeys(values: string[]) {
  const counts = new Map<string, number>()
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1)
  return [...counts.entries()].filter((entry) => entry[1] > 1).map(([value]) => value)
}

export function catalogIdentities(): V2Identity[] {
  return proposedCatalog().map((concept) => ({
    publicCode: concept.publicCode,
    name: concept.name,
    domain: concept.domain,
    category: concept.category,
    description: concept.description,
    keywords: [...concept.primaryKeywords, ...concept.synonyms],
  }))
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character] ?? character)
}

function readReviews(dir: string): Record<string, ReviewStatus> {
  try {
    const parsed = JSON.parse(readFileSync(join(dir, 'reviews.json'), 'utf8')) as Record<string, ReviewStatus>
    return parsed
  } catch {
    return {}
  }
}

function applyReview(candidate: V3Candidate, reviews: Record<string, ReviewStatus>): V3Candidate {
  return { ...candidate, reviewStatus: reviews[candidate.code] ?? 'needs_review' }
}

export function galleryHtml(candidates: V3Candidate[]) {
  const domains = ['physical', 'emotional', 'mental', 'causal']
  const sections = domains.map((domain) => {
    const cards = candidates.filter((entry) => entry.domain === domain).map((entry) => {
      const warnings = [
        entry.gates.semantic === 'semantic_review_required' ? 'semantic_review_required' : '',
        entry.gates.uniqueness === 'strong_duplicate' ? `strong duplicate ${entry.conflict ?? ''}` : '',
        entry.gates.readability === 'review' ? 'readability review' : '',
        entry.gates.technical === 'invalid' ? 'invalid svg' : '',
      ].filter(Boolean)
      return `<figure><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption><strong>${escapeHtml(entry.name)}</strong><br>${escapeHtml(entry.code)}<br>${escapeHtml(entry.domain)} · ${escapeHtml(entry.family)}<br>${escapeHtml(entry.reviewStatus)}<br>${escapeHtml(entry.motifId)}<br>${warnings.length ? escapeHtml(warnings.join(' · ')) : 'gates clear'}</figcaption></figure>`
    }).join('')
    return `<section><h2>${domain}</h2><div class="grid">${cards}</div></section>`
  })
  return `<!doctype html><meta charset="utf-8"><title>Foundry V3 pilot</title><style>body{margin:24px;background:#070b10;color:#e8eef7;font:13px sans-serif}h2{text-transform:capitalize}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:16px}img{width:100%;background:#101820;border-radius:8px}figcaption{margin-top:6px;line-height:1.4;color:#c5d2e2}</style><p>One artwork per theme. Comparison sizes are on the compare page.</p>${sections.join('')}`
}

export function compareHtml(candidates: V3Candidate[], previousCodes: Set<string>) {
  const cards = candidates.map((entry) => {
    const earlier = previousCodes.has(entry.code)
    const frameName = `frames/${entry.code}.svg`
    const sized = (src: string, size: number, label: string) => `<div><img alt="" width="${size}" height="${size}" loading="lazy" src="${src}"/><span>${label}</span></div>`
    return `<article id="${escapeHtml(entry.code)}"><h3>${escapeHtml(entry.name)}</h3><p>${escapeHtml(entry.code)} · ${escapeHtml(entry.motifId)} · ${escapeHtml(entry.constructionId)}</p><p>${escapeHtml(entry.plan.rationale)}</p><p>Semantic ${escapeHtml(entry.gates.semantic)}. Uniqueness ${escapeHtml(entry.gates.uniqueness)}. Readability ${escapeHtml(entry.gates.readability)}. SVG ${escapeHtml(entry.gates.technical)}.</p><p>${escapeHtml(entry.similarityReason ?? 'No strong duplicate.')}</p><p>Player frame at amplification ${entry.frame.amplification}: reference ${entry.frame.referenceFramePx}px, artwork about ${entry.frame.artworkPx}px, outline ${entry.frame.outlinePx}px. ${entry.frame.merged ? 'Distinct lines merge under the contour.' : 'Distinct lines stay separated.'} ${entry.frame.clipped ? 'Geometry is clipped.' : 'Geometry stays inside the frame.'} ${escapeHtml(entry.frame.contrast)}</p><div class="row">${sized(`svgs/${entry.code}.svg`, 128, 'V3')}${earlier ? sized(`v2/${entry.code}.svg`, 128, 'V2') : ''}${sized(`svgs/${entry.code}.svg`, 256, '256')}${sized(`svgs/${entry.code}.svg`, 128, '128')}${sized(`svgs/${entry.code}.svg`, 64, '64')}<div><div class="hex"><img alt="" src="${frameName}"/></div><span>assumption frame, amplification 4</span></div></div></article>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Foundry V3 comparison</title><style>body{margin:24px;background:#070b10;color:#e8eef7;font:13px sans-serif}article{margin:0 0 32px}.row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}img{background:#101820;border-radius:8px;display:block}.hex{width:176px;height:176px;background:#0c1218;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);display:grid;place-items:center;padding:18%} .hex img{width:100%;height:100%;background:transparent}span,p{color:#9aabbe}</style><p>These views belong to one theme. They are not additional sigils. The frame uses the Prime contour renderer at amplification 4.</p>${cards}`
}

export function generateV3Pilot(dir: string, identities = catalogIdentities(), inventory: InventoryRow[] | null = null) {
  const selected = pilotIdentities(identities)
  if (selected.length !== V3_PILOT_LIMIT) throw new Error('Refusing to generate anything other than the 48-sigil pilot.')
  const reviews = readReviews(dir)
  const candidates = certifyV3(selected).map((candidate) => applyReview(candidate, reviews))
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  mkdirSync(join(dir, 'frames'), { recursive: true })
  for (const candidate of candidates) {
    writeFileSync(join(dir, 'svgs', `${candidate.code}.svg`), candidate.svg)
    writeFileSync(join(dir, 'frames', `${candidate.code}.svg`), renderContouredSigil(candidate.svg, outlinePx(4)))
    if (!reviews[candidate.code]) reviews[candidate.code] = 'needs_review'
  }
  writeFileSync(join(dir, 'reviews.json'), JSON.stringify(reviews, null, 2))
  const previous = join(process.cwd(), 'var', 'foundry-v2-pilot', 'svgs')
  const copied = new Set<string>()
  mkdirSync(join(dir, 'v2'), { recursive: true })
  for (const candidate of candidates) {
    const source = join(previous, `${candidate.code}.svg`)
    if (!existsSync(source)) continue
    copyFileSync(source, join(dir, 'v2', `${candidate.code}.svg`))
    copied.add(candidate.code)
  }
  writeFileSync(join(dir, 'gallery.html'), galleryHtml(candidates))
  writeFileSync(join(dir, 'compare.html'), compareHtml(candidates, copied))
  const report = {
    generated: candidates.length,
    publishedByThisRun: 0,
    databaseWrites: 0,
    gates: {
      semantic: candidates.filter((entry) => entry.gates.semantic === 'semantic_review_required').map((entry) => entry.code),
      uniqueness: candidates.filter((entry) => entry.gates.uniqueness === 'strong_duplicate').map((entry) => ({ code: entry.code, conflict: entry.conflict, reason: entry.similarityReason })),
      readability: candidates.filter((entry) => entry.gates.readability === 'review').map((entry) => entry.code),
      technical: candidates.filter((entry) => entry.gates.technical === 'invalid').map((entry) => entry.code),
    },
    families: familyConcentration(candidates),
    motifs: candidates.map((entry) => ({ code: entry.code, name: entry.name, motifId: entry.motifId, constructionId: entry.constructionId, family: entry.family })),
    candidates: candidates.map((entry) => ({ ...entry, svg: undefined })),
  }
  writeFileSync(join(dir, 'semantic-report.json'), JSON.stringify(candidates.map((entry) => ({
    code: entry.code,
    name: entry.name,
    plan: entry.plan,
    gates: entry.gates,
    reviewStatus: entry.reviewStatus,
  })), null, 2))
  writeFileSync(join(dir, 'uniqueness-report.json'), JSON.stringify({
    strongDuplicates: report.gates.uniqueness,
    families: report.families,
  }, null, 2))
  writeFileSync(join(dir, 'summary.json'), JSON.stringify({ ...report, candidates: report.candidates }))
  if (inventory) writeFileSync(join(dir, 'catalog-audit.json'), JSON.stringify(catalogAudit(inventory, candidates), null, 2))
  return report
}

export function catalogAudit(rows: InventoryRow[], candidates: V3Candidate[] = []) {
  const local = proposedCatalog()
  const byCode = new Map(rows.map((row) => [row.public_code, row]))
  const reconciliation = reconcilePublication(rows)
  const v2Pilot = join(process.cwd(), 'var', 'foundry-v2-pilot', 'svgs')
  const v2Collection = join(process.cwd(), 'var', 'foundry-v2', 'svgs')
  return {
    ...reconciliation,
    domainCounts: {
      physical: rows.filter((row) => row.domain === 'physical').length,
      emotional: rows.filter((row) => row.domain === 'emotional').length,
      mental: rows.filter((row) => row.domain === 'mental').length,
      causal: rows.filter((row) => row.domain === 'causal').length,
    },
    concepts: local.map((concept) => {
      const row = byCode.get(concept.publicCode)
      return {
        code: concept.publicCode,
        name: concept.name,
        domain: concept.domain,
        subcategory: concept.category,
        description: concept.description,
        keywords: [...concept.primaryKeywords, ...concept.synonyms],
        databaseStatus: row?.status ?? 'missing',
        publishedVersion: row?.published_version ?? null,
        assetCount: row?.asset_count ?? 0,
        pendingVersions: row?.pending_versions ?? 0,
        approvedVersions: row?.approved_versions ?? 0,
        codesApplied: row?.codes_applied === true,
        bucket: row ? publicationBucket(row) : 'other',
        v2Collection: exists(join(v2Collection, `${concept.publicCode}.svg`)),
        v2Pilot: exists(join(v2Pilot, `${concept.publicCode}.svg`)),
        v3Pilot: candidates.some((entry) => entry.code === concept.publicCode),
      }
    }),
  }
}

function exists(path: string) {
  return existsSync(path)
}

export function readV3Summary(dir: string) {
  try {
    return JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')) as { candidates?: Array<Record<string, unknown>> }
  } catch {
    return null
  }
}

export function readV3Svg(dir: string, code: string) {
  try {
    return readFileSync(join(dir, 'svgs', `${code}.svg`), 'utf8')
  } catch {
    return null
  }
}

export function defaultV3Dir() {
  return join(process.cwd(), 'var', 'foundry-v3-pilot')
}

export function setLocalReview(dir: string, code: string, status: ReviewStatus, confirm = false) {
  if (!REVIEW_STATUSES.includes(status)) return { ok: false, wrote: false, database: 'not_written' as const, error: 'Unknown review status.' }
  if (status === 'accepted_for_review' && !confirm) {
    return { ok: false, wrote: false, needsConfirmation: true, database: 'not_written' as const, error: 'Confirm before accepting this local review. The database will not be written.' }
  }
  const reviews = readReviews(dir)
  if (!(code in reviews) && !exists(join(dir, 'svgs', `${code}.svg`))) {
    return { ok: false, wrote: false, database: 'not_written' as const, error: 'That sigil is not in the local V3 pilot.' }
  }
  reviews[code] = status
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'reviews.json'), JSON.stringify(reviews, null, 2))
  const message = status === 'accepted_for_review'
    ? `${code} is accepted for local review. No database draft was created.`
    : status === 'rejected'
      ? `${code} is rejected in the local pilot. Published artwork was not changed.`
      : `${code} is marked ${status} in the local pilot.`
  return { ok: true, wrote: true, status, database: 'not_written' as const, message }
}

export function keepCurrentArtwork(code: string) {
  return { ok: true, wrote: false, changed: false, database: 'not_written' as const, message: `Published artwork for ${code} was left unchanged.` }
}

export function regenerateLocalCandidate(dir: string, code: string, motifId?: string) {
  const identity = catalogIdentities().find((entry) => entry.publicCode === code)
  if (!identity) return null
  const pilot = new Set(pilotIdentities(catalogIdentities()).map((entry) => entry.publicCode))
  if (!pilot.has(code)) return null
  if (motifId) motifById(motifId)
  const ranked = rankMotifs(identity)
  const design = designForV3(identity, motifId ?? ranked[0]?.motif.id, motifId ? 1 : 0)
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  mkdirSync(join(dir, 'frames'), { recursive: true })
  writeFileSync(join(dir, 'svgs', `${code}.svg`), design.svg)
  writeFileSync(join(dir, 'frames', `${code}.svg`), renderContouredSigil(design.svg, outlinePx(4)))
  const reviews = readReviews(dir)
  reviews[code] = 'needs_review'
  writeFileSync(join(dir, 'reviews.json'), JSON.stringify(reviews, null, 2))
  return { code, motifId: design.plan.motifId, constructionId: design.plan.constructionId, database: 'not_written' as const, message: `${code} was prepared again in the local pilot. It was not published.` }
}
