import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { outlinePx } from './core/amplification.js'
import { generateV4Collection, strokeCertificate, type V4Design } from './core/foundryV4.js'
import { renderContouredSigil } from './core/svg.js'
import { catalogIdentities } from './foundryV3Workspace.js'

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[character] ?? character)
}

function gallery(designs: V4Design[]) {
  const domains = ['physical', 'emotional', 'mental', 'causal']
  const sections = domains.map((domain) => {
    const cards = designs.filter((entry) => entry.domain === domain).map((entry) => {
      const flag = entry.distinct ? 'distinct' : `review ${entry.conflict ?? ''}`
      return `<figure><img alt="" loading="lazy" src="svgs/${escapeHtml(entry.code)}.svg"/><figcaption><strong>${escapeHtml(entry.name)}</strong><br>${escapeHtml(entry.code)}<br>${escapeHtml(entry.constructorId)}<br>${escapeHtml(flag)}</figcaption></figure>`
    }).join('')
    return `<section><h2>${domain} (${designs.filter((entry) => entry.domain === domain).length})</h2><div class="grid">${cards}</div></section>`
  })
  return `<!doctype html><meta charset="utf-8"><title>Foundry V4 gallery</title><style>body{margin:24px;background:#070b10;color:#e8eef7;font:13px sans-serif}h2{text-transform:capitalize}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:14px}img{width:100%;background:#101820;border-radius:8px}figcaption{margin-top:6px;line-height:1.35;color:#c5d2e2}</style><p>374 themes. One local SVG each. Not published. Stroke thickness is applied later by the Prime player.</p>${sections.join('')}`
}

function contact(title: string, designs: V4Design[], srcPrefix: string) {
  const cells = designs.map((entry) => `<figure><img alt="" src="${srcPrefix}${escapeHtml(entry.code)}.svg"/><figcaption>${escapeHtml(entry.code)}</figcaption></figure>`).join('')
  return `<!doctype html><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{margin:16px;background:#070b10;color:#e8eef7;font:11px sans-serif}.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px}img{width:100%;background:#101820;border-radius:6px}figcaption{color:#9aabbe}</style><h1>${escapeHtml(title)}</h1><div class="grid">${cells}</div>`
}

function framesPage(designs: V4Design[]) {
  const wanted = ['P-VITALITY-001', 'E-PEACE-001', 'M-CLARITY-001', 'C-PROSPERITY-001']
  const sample = wanted.map((code) => designs.find((entry) => entry.code === code)).filter((entry): entry is V4Design => Boolean(entry))
  const cards = sample.map((entry) => {
    const levels = [1, 4, 8].map((level) => `<div><img alt="" src="frames/${level}/${escapeHtml(entry.code)}.svg"/><span>amplification ${level}</span></div>`).join('')
    return `<article><h2>${escapeHtml(entry.name)}</h2><p>${escapeHtml(entry.code)} · ${escapeHtml(entry.constructorId)}</p><div class="row">${levels}</div></article>`
  }).join('')
  return `<!doctype html><meta charset="utf-8"><title>Foundry V4 player frames</title><style>body{margin:24px;background:#070b10;color:#e8eef7;font:14px sans-serif}.row{display:flex;gap:16px}.hex{width:180px;height:180px;background:#0c1218;clip-path:polygon(50% 0,100% 25%,100% 75%,50% 100%,0 75%,0 25%);display:grid;place-items:center;padding:18%}img{width:140px;height:140px;background:transparent}span,p{color:#9aabbe}</style><p>Rendered with renderContouredSigil. One group, no white underlay.</p>${cards}`
}

export function writeV4Collection(dir: string) {
  const identities = catalogIdentities()
  const result = generateV4Collection(identities)
  mkdirSync(join(dir, 'svgs'), { recursive: true })
  for (const level of [1, 4, 8]) mkdirSync(join(dir, 'frames', String(level)), { recursive: true })
  const certificates = []
  for (const design of result.designs) {
    writeFileSync(join(dir, 'svgs', `${design.code}.svg`), design.svg)
    for (const level of [1, 4, 8]) {
      writeFileSync(join(dir, 'frames', String(level), `${design.code}.svg`), renderContouredSigil(design.svg, outlinePx(level)))
    }
    const certificate = strokeCertificate(design.svg)
    if (certificate.some((level) => !level.pass)) certificates.push({ code: design.code, certificate })
  }
  writeFileSync(join(dir, 'gallery.html'), gallery(result.designs))
  writeFileSync(join(dir, 'contact-all.html'), contact('All 374 Assumption Sigils', result.designs, 'svgs/'))
  for (const domain of ['physical', 'emotional', 'mental', 'causal']) {
    writeFileSync(join(dir, `contact-${domain}.html`), contact(`${domain} contact sheet`, result.designs.filter((entry) => entry.domain === domain), 'svgs/'))
  }
  writeFileSync(join(dir, 'player-frames.html'), framesPage(result.designs))
  const counts = new Map<string, number>()
  for (const design of result.designs) counts.set(design.constructorId, (counts.get(design.constructorId) ?? 0) + 1)
  const report = {
    generated: result.designs.length,
    comparisons: result.comparisons,
    unresolvedPairs: result.pairs,
    flaggedDesigns: result.designs.filter((entry) => !entry.distinct).map((entry) => ({ code: entry.code, conflict: entry.conflict, similarity: entry.similarity })),
    strokeFailures: certificates,
    constructors: Object.fromEntries([...counts.entries()].sort((a, b) => b[1] - a[1])),
    publishedByThisRun: 0,
    databaseWrites: 0,
    codesAppliedMutations: 0,
    activation: 'stopped for owner approval',
  }
  writeFileSync(join(dir, 'uniqueness.json'), JSON.stringify({ comparisons: result.comparisons, unresolved: result.pairs, flagged: report.flaggedDesigns }, null, 2))
  writeFileSync(join(dir, 'semantics.json'), JSON.stringify(result.designs.map((entry) => ({ code: entry.code, name: entry.name, domain: entry.domain, constructorId: entry.constructorId, explanation: entry.explanation })), null, 2))
  writeFileSync(join(dir, 'stroke-certification.json'), JSON.stringify({ standard: 'UNIVERSAL_STROKE_UNITS', failures: certificates, checked: result.designs.length }, null, 2))
  writeFileSync(join(dir, 'replacement-manifest.json'), JSON.stringify({
    status: 'awaiting owner approval',
    publishedCollection: 'unchanged',
    codesApplied: 'unchanged',
    designs: result.designs.map((entry) => ({ code: entry.code, name: entry.name, domain: entry.domain, file: `svgs/${entry.code}.svg`, constructorId: entry.constructorId, distinct: entry.distinct })),
  }, null, 2))
  writeFileSync(join(dir, 'report.json'), JSON.stringify(report, null, 2))
  writeFileSync(join(dir, 'RESTORE.md'), [
    '# Foundry V4 restoration',
    '',
    'This directory is a local candidate collection. It is not published and it did not write the database.',
    '',
    'Previous generation workspaces were copied to `api/var/backup/foundry-pre-v4/` before this run:',
    '',
    '- foundry-v2',
    '- foundry-v2-pilot',
    '- foundry-v2-pilot-thin',
    '- foundry-v3-pilot',
    '',
    'Those copies are the restoration source. The original workspace directories were left in place. Published SVG files under `web/public/prime/sigils/` and Codes Applied records were not modified.',
    '',
    'To discard this candidate, delete `api/var/foundry-v4/`. To inspect the previous pilots, open the backup directory. Do not copy these SVGs over the published collection until the owner approves activation.',
    '',
  ].join('\n'))
  return report
}
