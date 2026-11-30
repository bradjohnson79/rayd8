import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { outlinePx } from './core/amplification.js'
import { strokeReport, type DiversityDesign, type DiversityResult } from './core/foundryV4Diversity.js'
import { renderContouredSigil } from './core/svg.js'

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character] ?? character)
}

const PAGE = 'body{margin:24px;background:#070b10;color:#e8eef7;font:13px/1.4 sans-serif}a{color:#9ecbff}h1,h2{font-weight:600}img{width:100%;background:#101820;border-radius:8px}figcaption{margin-top:6px;color:#c5d2e2}'

function counts(designs: DiversityDesign[], key: (design: DiversityDesign) => string) {
  const map = new Map<string, number>()
  for (const design of designs) {
    const name = key(design)
    map.set(name, (map.get(name) ?? 0) + 1)
  }
  return Object.fromEntries([...map.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0])))
}

function gallery(designs: DiversityDesign[]) {
  const domains = ['physical', 'emotional', 'mental', 'causal']
  const sections = domains.map((domain) => {
    const cards = designs.filter((entry) => entry.domain === domain).map((entry) => (
      `<figure><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption><strong>${escapeHtml(entry.name)}</strong><br>${escapeHtml(entry.code)}<br>${escapeHtml(entry.plan.signature)}</figcaption></figure>`
    )).join('')
    return `<section><h2>${domain} (${designs.filter((entry) => entry.domain === domain).length})</h2><div class="grid">${cards}</div></section>`
  })
  return `<!doctype html><meta charset="utf-8"><title>Diversity gallery</title><style>${PAGE}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}</style><p>Local candidate collection. Not published. One universal stroke, applied later by the player.</p>${sections.join('')}`
}

function contact(title: string, designs: DiversityDesign[]) {
  const cells = designs.map((entry) => `<figure><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption>${escapeHtml(entry.code)}</figcaption></figure>`).join('')
  return `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>${PAGE}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}figcaption{font-size:11px}</style><h1>${escapeHtml(title)}</h1><div class="grid">${cells}</div>`
}

function neighbours(designs: DiversityDesign[]) {
  const byCode = new Map(designs.map((entry) => [entry.code, entry]))
  const cards = designs.map((entry) => {
    const near = entry.nearest.map((item) => {
      const other = byCode.get(item.code)
      return `<figure><img alt="" loading="lazy" src="svgs/${escapeHtml(item.code)}.svg"/><figcaption>${escapeHtml(item.code)}<br>${escapeHtml(other?.name ?? '')}<br>distance ${item.distance.toFixed(3)}</figcaption></figure>`
    }).join('')
    return `<article><figure class="self"><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption><strong>${escapeHtml(entry.name)}</strong><br>${escapeHtml(entry.code)}<br>${escapeHtml(entry.plan.signature)}</figcaption></figure><div class="near">${near}</div></article>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Nearest neighbours</title><style>${PAGE}article{display:grid;grid-template-columns:180px 1fr;gap:18px;margin:0 0 22px;padding-bottom:16px;border-bottom:1px solid #1c2836}.near{display:grid;grid-template-columns:repeat(3,minmax(0,160px));gap:12px}</style><h1>Three nearest designs for every accepted sigil</h1><p>Separation combines silhouette difference, structural-similarity difference, and construction difference. A smaller number is the pair to inspect by eye. Hash distance is not used for this ranking.</p>${cards}`
}

function beforeAfter(designs: DiversityDesign[]) {
  const cards = designs.map((entry) => `<article><figure><img alt="" loading="lazy" src="../foundry-v4/svgs/${escapeHtml(entry.code)}.svg"/><figcaption>V4 ${escapeHtml(entry.code)}</figcaption></figure><figure><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption>Diversity ${escapeHtml(entry.name)}</figcaption></figure></article>`).join('')
  return `<!doctype html><meta charset="utf-8"><title>Before and after</title><style>${PAGE}article{display:grid;grid-template-columns:160px 160px;gap:16px;margin-bottom:16px}</style><h1>V4 beside the diversity candidate</h1>${cards}`
}

function closest(designs: DiversityDesign[]) {
  const byCode = new Map(designs.map((entry) => [entry.code, entry]))
  const seen = new Set<string>()
  const pairs: Array<{ distance: number; left: DiversityDesign; right: DiversityDesign }> = []
  for (const design of designs) {
    const neighbour = design.nearest[0]
    if (!neighbour) continue
    const other = byCode.get(neighbour.code)
    if (!other) continue
    const key = [design.code, other.code].sort().join('|')
    if (seen.has(key)) continue
    seen.add(key)
    pairs.push({ distance: neighbour.distance, left: design, right: other })
  }
  pairs.sort((left, right) => left.distance - right.distance)
  const cards = pairs.slice(0, 24).map((pair) => `<article><figure><img alt="" src="svgs/${escapeHtml(pair.left.code)}.svg"/><figcaption>${escapeHtml(pair.left.code)}<br>${escapeHtml(pair.left.name)}<br>${escapeHtml(pair.left.plan.signature)}</figcaption></figure><figure><img alt="" src="svgs/${escapeHtml(pair.right.code)}.svg"/><figcaption>${escapeHtml(pair.right.code)}<br>${escapeHtml(pair.right.name)}<br>${escapeHtml(pair.right.plan.signature)}<br>separation ${pair.distance.toFixed(3)}</figcaption></figure></article>`).join('')
  return `<!doctype html><meta charset="utf-8"><title>Closest pairs</title><style>${PAGE}article{display:grid;grid-template-columns:220px 260px;gap:18px;margin-bottom:18px}</style><h1>Closest accepted pairs</h1>${cards}`
}

function framesPage(designs: DiversityDesign[]) {
  const sample = designs.filter((entry) => ['P-VITALITY-001', 'P-CIRCULATION-001', 'E-PEACE-001', 'E-COURAGE-001', 'M-CLARITY-001', 'C-PROSPERITY-001'].includes(entry.code))
  const cards = sample.map((entry) => {
    const levels = [1, 4, 8].map((level) => `<div><div class="hex"><img alt="" src="frames/${level}/${escapeHtml(entry.code)}.svg"/></div><span>amplification ${level}</span></div>`).join('')
    return `<article><h2>${escapeHtml(entry.name)}</h2><p>${escapeHtml(entry.code)}</p><div class="row">${levels}</div></article>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Player frames</title><style>${PAGE}.row{display:flex;gap:16px}.hex{width:180px;height:180px;background:#0c1218;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);display:grid;place-items:center;padding:18%}img{width:140px;height:140px;background:transparent}</style><p>Rendered with the existing player stroke function. Source files keep one stroke width; amplification replaces it.</p>${cards}`
}

export function writeDiversityWorkspace(
  dir: string,
  result: DiversityResult,
  audit: { legacyUnresolved: number; withinPairs: number; withinConflicts: number; withinRate: number; acrossPairs: number; acrossConflicts: number; acrossRate: number; examples: Array<{ left: string; right: string; constructors: string; layer: string; detail: string }> },
) {
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  mkdirSync(join(dir, 'rejected'), { recursive: true })
  mkdirSync(join(dir, 'alternates'), { recursive: true })
  for (const level of [1, 4, 8]) mkdirSync(join(dir, 'frames', String(level)), { recursive: true })
  const strokeFailures: Array<{ code: string }> = []
  for (const design of result.designs) {
    writeFileSync(join(dir, 'svgs', `${design.code}.svg`), design.svg)
    for (const level of [1, 4, 8]) {
      writeFileSync(join(dir, 'frames', String(level), `${design.code}.svg`), renderContouredSigil(design.svg, outlinePx(level)))
    }
    if (!strokeReport(design.svg).pass) strokeFailures.push({ code: design.code })
    design.alternates.forEach((alternate, index) => {
      writeFileSync(join(dir, 'alternates', `${design.code}--${index + 1}.svg`), alternate.svg)
    })
  }
  const rejectedWithArt = result.rejected.filter((entry) => entry.svg)
  rejectedWithArt.forEach((entry, index) => writeFileSync(join(dir, 'rejected', `${index}.svg`), entry.svg!))

  const primaries = counts(result.designs, (design) => design.plan.dominant)
  const relations = counts(result.designs, (design) => design.plan.relation)
  const accents = result.designs.filter((design) => design.plan.accent).length
  const distances = result.designs.map((design) => design.nearest[0]?.distance ?? 1).sort((left, right) => left - right)
  const registry = result.designs.map((design) => ({
    code: design.code,
    name: design.name,
    domain: design.domain,
    motif: design.plan.motif,
    composition: design.plan.signature,
    geometry: {
      dominant: design.plan.dominant,
      supporting: design.plan.supporting,
      relation: design.plan.relation,
      turn: design.plan.turn,
      accent: design.plan.accent,
      accentPlace: design.plan.accentPlace,
      symmetry: design.plan.symmetry,
      direction: design.plan.direction,
    },
    descriptors: design.plan.distinctions,
    negativeSpace: design.plan.negativeSpace,
    fingerprint: {
      label: design.fingerprint.label,
      signature: design.fingerprint.signature,
      structure: design.fingerprint.structure.map((value) => Math.round(value * 1000) / 1000),
      poseHash: design.fingerprint.hashes[0]?.toString(16).padStart(16, '0') ?? '',
    },
    nearest: design.nearest,
    uniqueness: result.conflicts.some((conflict) => conflict.left === design.code || conflict.right === design.code) ? 'conflict' : 'passed-all-layers',
    explanation: design.explanation,
    alternates: design.alternates.map((alternate) => ({ signature: alternate.signature, distance: alternate.distance })),
  }))

  writeFileSync(join(dir, 'gallery.html'), gallery(result.designs))
  writeFileSync(join(dir, 'contact-all.html'), contact('Complete collection', result.designs))
  for (const domain of ['physical', 'emotional', 'mental', 'causal']) {
    writeFileSync(join(dir, `contact-${domain}.html`), contact(`${domain} contact sheet`, result.designs.filter((entry) => entry.domain === domain)))
  }
  writeFileSync(join(dir, 'neighbours.html'), neighbours(result.designs))
  writeFileSync(join(dir, 'closest.html'), closest(result.designs))
  writeFileSync(join(dir, 'before-after.html'), beforeAfter(result.designs))
  writeFileSync(join(dir, 'player-frames.html'), framesPage(result.designs))
  const calibration = audit.examples.map((example) => `<article><figure><img alt="" src="../foundry-v4/svgs/${escapeHtml(example.left)}.svg"/><figcaption>${escapeHtml(example.left)}</figcaption></figure><figure><img alt="" src="../foundry-v4/svgs/${escapeHtml(example.right)}.svg"/><figcaption>${escapeHtml(example.right)}<br>${escapeHtml(example.layer)}<br>${escapeHtml(example.detail)}</figcaption></figure></article>`).join('')
  writeFileSync(join(dir, 'calibration.html'), `<!doctype html><meta charset="utf-8"><title>V4 calibration</title><style>${PAGE}article{display:grid;grid-template-columns:180px 220px;gap:16px;margin-bottom:16px}</style><h1>V4 pairs the new gate rejects</h1><p>Legacy silhouette gate unresolved pairs: ${audit.legacyUnresolved}. Sampled same-constructor conflicts: ${audit.withinConflicts}/${audit.withinPairs}. Cross-constructor representative conflicts: ${audit.acrossConflicts}/${audit.acrossPairs}.</p>${calibration}`)
  const refused = rejectedWithArt.map((entry, index) => {
    const against = result.designs.some((design) => design.code === entry.against)
      ? `<figure><img alt="" src="svgs/${escapeHtml(entry.against)}.svg"/><figcaption>accepted ${escapeHtml(entry.against)}</figcaption></figure>`
      : `<p>${escapeHtml(entry.against)}</p>`
    return `<article><figure><img alt="" src="rejected/${index}.svg"/><figcaption>refused ${escapeHtml(entry.code)}<br>${escapeHtml(entry.layer)}<br>${escapeHtml(entry.detail)}</figcaption></figure>${against}</article>`
  }).join('')
  writeFileSync(join(dir, 'rejected.html'), `<!doctype html><meta charset="utf-8"><title>Rejected candidates</title><style>${PAGE}article{display:grid;grid-template-columns:220px 220px;gap:16px;margin-bottom:16px}</style><h1>Candidates refused by the uniqueness gate</h1>${refused}`)
  const distributionRows = [
    ...Object.entries(primaries).map(([name, count]) => `<tr><td>primary</td><td>${escapeHtml(name)}</td><td>${count}</td></tr>`),
    ...Object.entries(relations).map(([name, count]) => `<tr><td>relation</td><td>${escapeHtml(name)}</td><td>${count}</td></tr>`),
  ].join('')
  writeFileSync(join(dir, 'distribution.html'), `<!doctype html><meta charset="utf-8"><title>Construction distribution</title><style>${PAGE}td{padding:4px 10px;border-bottom:1px solid #1c2836}</style><h1>Construction distribution</h1><p>Independent third-part compositions: ${accents}. Shared primitives are allowed. Repeated signatures are not.</p><table>${distributionRows}</table>`)
  writeFileSync(join(dir, 'semantics.html'), `<!doctype html><meta charset="utf-8"><title>Semantic notes</title><style>${PAGE}li{margin:0 0 10px}</style><h1>Semantic notes</h1><ol>${result.designs.map((entry) => `<li><strong>${escapeHtml(entry.code)}</strong> ${escapeHtml(entry.explanation)}</li>`).join('')}</ol>`)
  writeFileSync(join(dir, 'conflicts.html'), `<!doctype html><meta charset="utf-8"><title>Unresolved conflicts</title><style>${PAGE}</style><h1>Unresolved similarity conflicts</h1><p>${result.conflicts.length} conflicts. ${result.unresolved.length} themes remain without an accepted design.</p><ul>${result.conflicts.map((entry) => `<li>${escapeHtml(entry.left)} / ${escapeHtml(entry.right)} · ${escapeHtml(entry.layer)} · ${escapeHtml(entry.detail)}</li>`).join('')}</ul><h2>Unresolved themes</h2><ul>${result.unresolved.map((entry) => `<li>${escapeHtml(entry.code)} ${escapeHtml(entry.name)} — ${escapeHtml(entry.reason)}</li>`).join('')}</ul>`)
  writeFileSync(join(dir, 'index.html'), `<!doctype html><meta charset="utf-8"><title>Foundry diversity review</title><style>${PAGE}li{margin:8px 0}</style><h1>Foundry diversity review</h1><ul><li><a href="gallery.html">Gallery</a></li><li><a href="contact-all.html">Complete contact sheet</a></li><li><a href="contact-physical.html">Physical</a></li><li><a href="contact-emotional.html">Emotional</a></li><li><a href="contact-mental.html">Mental</a></li><li><a href="contact-causal.html">Causal</a></li><li><a href="neighbours.html">Nearest neighbours</a></li><li><a href="closest.html">Closest accepted pairs</a></li><li><a href="before-after.html">Before and after V4</a></li><li><a href="calibration.html">V4 pairs this gate catches</a></li><li><a href="rejected.html">Refused candidates</a></li><li><a href="distribution.html">Construction distribution</a></li><li><a href="semantics.html">Semantic notes</a></li><li><a href="conflicts.html">Conflicts and unresolved themes</a></li><li><a href="player-frames.html">Player frames</a></li></ul>`)

  const report = {
    generated: result.designs.length,
    unresolved: result.unresolved,
    comparisons: result.comparisons,
    conflicts: result.conflicts,
    failureCounts: result.failureCounts,
    shortOfThreeCandidates: result.designs.filter((design) => design.alternates.length < 2).map((design) => design.code),
    primaries,
    relations,
    independentAccents: accents,
    nearestDistance: { min: distances[0] ?? null, median: distances[Math.floor(distances.length / 2)] ?? null },
    calibration: audit,
    strokeFailures,
    publishedByThisRun: 0,
    databaseWrites: 0,
    codesAppliedMutations: 0,
    activation: 'stopped for owner approval',
  }
  writeFileSync(join(dir, 'registry.json'), JSON.stringify(registry, null, 2))
  writeFileSync(join(dir, 'semantics.json'), JSON.stringify(result.designs.map((entry) => ({ code: entry.code, name: entry.name, domain: entry.domain, signature: entry.plan.signature, explanation: entry.explanation })), null, 2))
  writeFileSync(join(dir, 'uniqueness.json'), JSON.stringify({ comparisons: result.comparisons, conflicts: result.conflicts, unresolved: result.unresolved }, null, 2))
  writeFileSync(join(dir, 'distribution.json'), JSON.stringify({ primaries, relations, independentAccents: accents }, null, 2))
  writeFileSync(join(dir, 'stroke-certification.json'), JSON.stringify({ standard: 'UNIVERSAL_STROKE_UNITS', failures: strokeFailures, checked: result.designs.length }, null, 2))
  writeFileSync(join(dir, 'replacement-manifest.json'), JSON.stringify({
    status: 'awaiting owner approval',
    publishedCollection: 'unchanged',
    codesApplied: 'unchanged',
    designs: result.designs.map((entry) => ({ code: entry.code, name: entry.name, domain: entry.domain, file: `svgs/${entry.code}.svg`, signature: entry.plan.signature })),
  }, null, 2))
  writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2))
  writeFileSync(join(dir, 'RESTORE.md'), [
    '# Diversity candidate restoration',
    '',
    'This directory is a local candidate. It is not published and it did not write the database.',
    '',
    'The rejected V4 collection remains at `api/var/foundry-v4/`.',
    'A copy taken before this refinement is at `api/var/backup/foundry-v4-pre-diversity/`.',
    '',
    'Do not copy these SVGs over `web/public/prime/sigils/` until the owner approves activation.',
    '',
  ].join('\n'))
  return report
}
