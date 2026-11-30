import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { renderContouredSigil, svgHash } from './core/svg.js'
import { outlinePx } from './core/amplification.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET } from './core/manifest.js'
import { proposedCatalog } from './core/proposedCatalog.js'
import {
  V2_FAMILIES,
  certifyCollection,
  compareDesigns,
  contactSheet,
  designFor,
  preferredFamily,
  selectPilot,
  strokesFromSvg,
  type V2Candidate,
  type V2Family,
  type V2Identity,
} from './core/foundryV2.js'
import { appendAssetVersion, ensureDraftFromCatalog, listFoundrySigils } from './foundryState.js'
import { persistArtworkVersion } from './foundryDurable.js'
import { env } from '../../env.js'

const root = join(process.cwd(), 'var', 'foundry-v2')

function identities(): V2Identity[] {
  return proposedCatalog().map((concept) => ({
    publicCode: concept.publicCode,
    name: concept.name,
    domain: concept.domain,
    category: concept.category,
    description: concept.description,
    keywords: [...concept.primaryKeywords, ...concept.synonyms],
  }))
}

export function auditFoundryCatalog(databaseCount: number | null = null) {
  const concepts = proposedCatalog()
  const counts = new Map<string, number>()
  const domains: Record<string, number> = { physical: 0, emotional: 0, mental: 0, causal: 0 }
  for (const concept of concepts) {
    counts.set(concept.publicCode, (counts.get(concept.publicCode) ?? 0) + 1)
    domains[concept.domain] = (domains[concept.domain] ?? 0) + 1
  }
  return {
    source: 'prime-dev inventory is the database count; the in-code catalog is the generation list',
    codeCatalog: concepts.length,
    databaseCount,
    manifestTarget: FULL_CATALOG_TARGET,
    domainTargets: DOMAIN_TARGETS,
    domainCounts: domains,
    duplicateCodes: [...counts.entries()].filter((entry) => entry[1] > 1).map(([code]) => code),
    missingFromTarget: FULL_CATALOG_TARGET - concepts.length,
    unpublishedConcepts: concepts.filter((concept) => concept.conceptStatus !== 'approved_concept').length,
  }
}

export function generateV2Preview(dir = root, source = identities()) {
  const candidates = certifyCollection(source)
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  const summary = summarize(candidates)
  writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary))
  writeFileSync(join(dir, 'contact-sheet.html'), contactSheet(candidates))
  for (const candidate of candidates) {
    writeFileSync(join(dir, 'svgs', `${candidate.code}.svg`), candidate.svg)
  }
  return summary
}

export function summarize(candidates: V2Candidate[]) {
  const distinct = candidates.filter((entry) => entry.distinct && !entry.invalid && !entry.blank)
  return {
    generated: candidates.length,
    rendered: candidates.filter((entry) => !entry.invalid && !entry.blank).length,
    certifiedDistinct: distinct.length,
    exactDuplicates: candidates.filter((entry) => entry.conflict !== null && entry.attempt >= V2_FAMILIES.length - 1).length,
    nearDuplicates: candidates.filter((entry) => !entry.distinct).length,
    reviewFlags: candidates.filter((entry) => !entry.distinct).map((entry) => ({ code: entry.code, conflict: entry.conflict, family: entry.family })),
    invalid: candidates.filter((entry) => entry.invalid).length,
    blank: candidates.filter((entry) => entry.blank).length,
    clipped: candidates.filter((entry) => entry.clipped).length,
    dense: candidates.filter((entry) => entry.dense).length,
    unpublishedDrafts: 0,
    publishedByThisRun: 0,
    candidates: candidates.map(({ svg: _svg, ...entry }) => entry),
  }
}

export function readV2Summary(dir = root) {
  try {
    return JSON.parse(readFileSync(join(dir, 'summary.json'), 'utf8')) as ReturnType<typeof summarize>
  } catch {
    return null
  }
}

export function readV2Svg(code: string, dir = root) {
  try {
    return readFileSync(join(dir, 'svgs', `${code}.svg`), 'utf8')
  } catch {
    return null
  }
}

export function generateV2Pilot(dir = join(process.cwd(), 'var', 'foundry-v2-pilot'), previousDir = root) {
  const picks = selectPilot(identities())
  const forced = new Map(picks.map((pick) => [pick.identity.publicCode, pick.family]))
  const candidates = certifyCollection(picks.map((pick) => pick.identity), (identity, attempt) => forced.get(identity.publicCode) ?? preferredFamily(identity, Math.floor(attempt / 3)))
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  const comparisons = candidates.map((candidate) => {
    let previousSvg: string | null = null
    try {
      previousSvg = readFileSync(join(previousDir, 'svgs', `${candidate.code}.svg`), 'utf8')
    } catch {
      previousSvg = null
    }
    const previousScore = previousSvg
      ? compareDesigns(
          { code: candidate.code, family: candidate.family, attempt: candidate.attempt, strokes: strokesFromSvg(candidate.svg), svg: candidate.svg, metrics: { fill: 0, silhouette: 0, negative: 1, density: 0, hash: '' } },
          { code: `${candidate.code}-previous`, family: candidate.family, attempt: 0, strokes: strokesFromSvg(previousSvg), svg: previousSvg, metrics: { fill: 0, silhouette: 0, negative: 1, density: 0, hash: 'previous' } },
        )
      : null
    return { code: candidate.code, family: candidate.family, changedFromPrevious: previousScore ? !previousScore.strong : null, at64: previousScore?.at64 ?? null }
  })
  const summary = { ...summarize(candidates), pilot: true, comparisons, publishedByThisRun: 0 }
  writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary))
  writePilotViews(dir, candidates, previousDir)
  for (const candidate of candidates) writeFileSync(join(dir, 'svgs', `${candidate.code}.svg`), candidate.svg)
  return summary
}

export function writePilotViews(dir: string, candidates: V2Candidate[], previousDir = root, strokeBeforeDir = join(process.cwd(), 'var', 'foundry-v2-pilot-thin')) {
  const gallery = contactSheet(candidates).replace('<title>Foundry V2 contact sheet</title>', '<title>Foundry V2 pilot — one artwork per theme</title>')
  writeFileSync(join(dir, 'contact-sheet.html'), gallery)
  writeFileSync(join(dir, 'gallery.html'), gallery)
  writeFileSync(join(dir, 'compare.html'), compareSheet(candidates, previousDir, strokeBeforeDir))
}

function compareSheet(candidates: V2Candidate[], previousDir: string, strokeBeforeDir: string) {
  const cards = candidates.map((candidate) => {
    const current = candidate.svg
    const earlier = readOptionalSvg(previousDir, candidate.code)
    const beforeStroke = readOptionalSvg(strokeBeforeDir, candidate.code)
    const frame = renderContouredSigil(current, outlinePx(4))
    const sized = (svg: string, size: number, label: string) => `<div><img alt="" width="${size}" height="${size}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}"/><span>${label}</span></div>`
    return `<article><h3>${candidate.name}</h3><p>${candidate.code} · ${candidate.family} · ${candidate.domain}</p><div class="row">${sized(current, 128, 'selected')}${beforeStroke ? sized(beforeStroke, 128, 'thinner stroke') : ''}${earlier ? sized(earlier, 128, 'earlier V2') : ''}${sized(current, 256, '256')}${sized(current, 64, '64')}<div><div class="hex"><img alt="" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(frame)}"/></div><span>frame, amplification 4</span></div></div></article>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Compare versions</title><style>body{margin:24px;background:#070b10;color:#e8eef7;font:13px sans-serif}article{margin:0 0 28px}.row{display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap}img{background:#101820;border-radius:8px;display:block}.hex{width:176px;height:176px;background:#0c1218;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);display:grid;place-items:center}.hex img{width:64%;height:64%;background:transparent}span,p{color:#9aabbe}</style><p>Optional comparison. These extra images are not additional sigils.</p>${cards}`
}

function readOptionalSvg(dir: string, code: string) {
  try {
    return readFileSync(join(dir, 'svgs', `${code}.svg`), 'utf8')
  } catch {
    return null
  }
}

export function readV2ContactSheet(dir = root) {
  try {
    return readFileSync(join(dir, 'contact-sheet.html'), 'utf8')
  } catch {
    return null
  }
}

export function regenerateV2Candidate(code: string, family?: V2Family, dir = root) {
  const concept = identities().find((entry) => entry.publicCode === code)
  if (!concept) return null
  const chosen = family && V2_FAMILIES.includes(family) ? family : preferredFamily(concept, 0)
  const design = designFor(concept, 0, chosen)
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  writeFileSync(join(dir, 'svgs', `${code}.svg`), design.svg)
  const summary = readV2Summary(dir)
  if (summary) {
    summary.candidates = summary.candidates.map((entry) => entry.code === code ? { ...entry, family: chosen, distinct: false, conflict: 'regenerated — recheck the collection before counting it distinct' } : entry)
    writeFileSync(join(dir, 'summary.json'), JSON.stringify(summary))
  }
  return { code, family: chosen, svg: design.svg }
}

export async function acceptV2Candidate(code: string, confirm: boolean) {
  if (!confirm) {
    return { ok: false, needsConfirmation: true, wrote: false, version: null, error: 'Accepting a preview needs an explicit confirmation.' }
  }
  const svg = readV2Svg(code)
  const concept = proposedCatalog().find((entry) => entry.publicCode === code)
  if (!svg || !concept) {
    return { ok: false, needsConfirmation: false, wrote: false, version: null, error: 'There is no preview for that sigil.' }
  }
  ensureDraftFromCatalog(code)
  const hash = svgHash(svg)
  const family = readV2Summary()?.candidates.find((entry) => entry.code === code)?.family ?? 'organic'
  const existing = listFoundrySigils().find((entry) => entry.publicCode === code)
  if (existing?.versions.some((version) => version.hash === hash)) {
    return { ok: true, needsConfirmation: false, wrote: false, version: existing.versions.find((version) => version.hash === hash)?.version ?? null, error: null }
  }
  const stored = appendAssetVersion({
    publicCode: code,
    svg,
    hash,
    pngKey: `prime-dev/foundry-v2/${code}.svg`,
    transparencyOk: true,
    generationSource: 'local_svg',
    design: { primaryFamily: family, secondaryFamily: family, silhouette: 'mixed', composition: 'v2-preview' },
  })
  if (!stored) {
    return { ok: false, needsConfirmation: false, wrote: false, version: null, error: 'The draft could not be opened.' }
  }
  if (env.NODE_ENV !== 'test') {
    await persistArtworkVersion({
      publicCode: concept.publicCode,
      name: concept.name,
      domain: concept.domain,
      category: concept.category,
      description: concept.description,
      assumptionStatement: concept.assumptionStatement,
      primaryKeywords: concept.primaryKeywords,
      synonyms: concept.synonyms,
      version: stored.version,
      svg,
      hash,
      pngKey: null,
      png: null,
      transparencyOk: true,
      reviewStatus: 'pending',
      generationSource: 'local_svg',
      design: { primaryFamily: family, secondaryFamily: family, silhouette: 'mixed', composition: 'v2-preview' },
    })
  }
  return { ok: true, needsConfirmation: false, wrote: true, version: stored.version, error: null }
}
