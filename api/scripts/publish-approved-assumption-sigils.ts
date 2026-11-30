import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { postgresClient } from '../src/db/client.js'
import { env } from '../src/env.js'
import { artworkHash } from '../src/modules/prime/core/artworkSeparation.js'
import { planApprovedPublication, type AssumptionDomain, type PublicationConcept } from '../src/modules/prime/core/approvedPublication.js'
import { readCandidateSigil } from '../src/modules/prime/candidateSigils.js'
import { PRIME_DEV_BRANCH_ID, PRODUCTION_BRANCH_ID } from '../src/modules/prime/primeDevGuard.js'

const backupDir = join(process.cwd(), 'var/backups/prime-pre-final-sigil-publication')
const domains = new Set<AssumptionDomain>(['physical', 'emotional', 'mental', 'causal'])

function rowsOf(result: unknown) {
  return Array.isArray(result) ? result as Array<Record<string, unknown>> : []
}

async function main() {
  if (!postgresClient) throw new Error('Database is not connected.')
  if (env.NODE_ENV === 'production' || env.PRIME_ENABLED !== 'true') {
    throw new Error('Publication is refused outside local Prime development.')
  }
  const branchRows = rowsOf(await postgresClient`SELECT current_setting('neon.branch_id', true) AS branch_id`)
  const branchId = String(branchRows[0]?.branch_id ?? '')
  if (branchId !== PRIME_DEV_BRANCH_ID || branchId === PRODUCTION_BRANCH_ID) {
    throw new Error(`Refusing publication. Connected branch is ${branchId || 'unknown'}.`)
  }

  const concepts = rowsOf(await postgresClient`
    SELECT id, public_code, name, domain, category, description, assumption_statement,
      primary_keywords, secondary_keywords, semantic_tags, synonyms, related_codes,
      status, published_version, concept_status
    FROM prime_assumption_sigils
    ORDER BY public_code
  `)
  const assets = rowsOf(await postgresClient`
    SELECT asset.id, sigil.public_code, asset.version, asset.svg_hash, asset.svg_text,
      asset.png_storage_key, asset.review_status, asset.generation_source, asset.codes_applied,
      asset.codes_applied_at, asset.codes_applied_by, asset.width, asset.height, asset.created_at
    FROM prime_sigil_assets AS asset
    JOIN prime_assumption_sigils AS sigil ON sigil.id = asset.sigil_id
    ORDER BY sigil.public_code, asset.version
  `)

  mkdirSync(backupDir, { recursive: true })
  writeFileSync(join(backupDir, 'concepts.json'), JSON.stringify(concepts))
  writeFileSync(join(backupDir, 'assets.json'), JSON.stringify(assets))
  const rereadConcepts = JSON.parse(readFileSync(join(backupDir, 'concepts.json'), 'utf8')) as unknown[]
  const rereadAssets = JSON.parse(readFileSync(join(backupDir, 'assets.json'), 'utf8')) as unknown[]
  if (rereadConcepts.length !== concepts.length || rereadAssets.length !== assets.length) {
    throw new Error('The local backup could not be read back completely.')
  }

  const versionsByCode = new Map<string, PublicationConcept['versions']>()
  for (const asset of assets) {
    const code = String(asset.public_code)
    const versions = versionsByCode.get(code) ?? []
    versions.push({
      version: Number(asset.version),
      hash: String(asset.svg_hash),
      codesApplied: asset.codes_applied === true,
    })
    versionsByCode.set(code, versions)
  }
  const publicationConcepts: PublicationConcept[] = []
  for (const concept of concepts) {
    const domain = String(concept.domain)
    if (!domains.has(domain as AssumptionDomain)) {
      throw new Error(`Stopping. ${String(concept.public_code)} has an unknown domain.`)
    }
    publicationConcepts.push({
      code: String(concept.public_code),
      name: String(concept.name),
      domain: domain as AssumptionDomain,
      publishedVersion: concept.published_version == null ? null : Number(concept.published_version),
      versions: versionsByCode.get(String(concept.public_code)) ?? [],
    })
  }
  const approved = publicationConcepts.flatMap((concept) => {
    const svg = readCandidateSigil(concept.code)
    return svg ? [{ code: concept.code, hash: artworkHash(svg), svg }] : []
  })
  const plan = planApprovedPublication(publicationConcepts, approved.map(({ code, hash }) => ({ code, hash })))
  if (!plan.ok) {
    writeFileSync(join(backupDir, 'plan-problems.json'), JSON.stringify(plan.problems, null, 2))
    throw new Error(`Publication stopped. ${plan.problems.join(' ')}`)
  }
  const artwork = new Map(approved.map((entry) => [entry.code, entry.svg]))
  writeFileSync(join(backupDir, 'actions.json'), JSON.stringify(plan.actions, null, 2))
  writeFileSync(join(backupDir, 'summary.json'), JSON.stringify({
    connectedBranch: branchId,
    productionBranch: PRODUCTION_BRANCH_ID,
    backupBranch: 'br-wandering-river-akvzsato',
    backupBranchName: 'prime-pre-final-sigil-publication',
    concepts: concepts.length,
    assets: assets.length,
    verifiedReadback: true,
    register: plan.actions.filter((action) => action.action === 'register').length,
    reuse: plan.actions.filter((action) => action.action === 'reuse').length,
    codesReset: plan.actions.filter((action) => action.resetBecauseArtworkChanged).map((action) => action.code),
    recovery: 'Restore prime-dev from Neon branch br-wandering-river-akvzsato or from concepts.json and assets.json in this directory. Do not restore either copy onto production.',
  }, null, 2))

  await postgresClient.begin(async (tx) => {
    for (const action of plan.actions) {
      if (action.action === 'register') {
        const svg = artwork.get(action.code)
        if (!svg) throw new Error(`Approved artwork disappeared for ${action.code}.`)
        const inserted = await tx`
          INSERT INTO prime_sigil_assets (
            sigil_id, version, svg_hash, svg_text, width, height, review_status,
            generation_source, codes_applied, transparency_report
          )
          SELECT id, ${action.version}, ${action.hash}, ${svg}, 1024, 1024, 'approved',
            'local_svg', false, ${JSON.stringify({ ok: true })}::jsonb
          FROM prime_assumption_sigils
          WHERE public_code = ${action.code}
          RETURNING version
        `
        if (rowsOf(inserted).length !== 1) throw new Error(`Artwork for ${action.code} was not inserted.`)
      }
      const updated = await tx`
        UPDATE prime_assumption_sigils
        SET status = 'published', published_version = ${action.version}, updated_at = now()
        WHERE public_code = ${action.code}
        RETURNING public_code
      `
      if (rowsOf(updated).length !== 1) throw new Error(`Published pointer for ${action.code} was not updated.`)
    }
    const check = rowsOf(await tx`
      SELECT count(*)::int AS concepts,
        count(*) FILTER (WHERE published_version IS NOT NULL)::int AS pointed
      FROM prime_assumption_sigils
      WHERE status = 'published'
    `)
    if (Number(check[0]?.concepts) !== 374 || Number(check[0]?.pointed) !== 374) {
      throw new Error('The publication transaction did not leave one published pointer for every concept.')
    }
  })

  const published = rowsOf(await postgresClient`
    SELECT domain, count(*)::int AS concepts
    FROM prime_assumption_sigils
    WHERE status = 'published' AND published_version IS NOT NULL
    GROUP BY domain
    ORDER BY domain
  `)
  console.log(JSON.stringify({ branchId, published, registered: plan.actions.length }, null, 2))
  await postgresClient.end()
}

main().catch(async (error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Publication failed.')
  await postgresClient?.end()
  process.exit(1)
})
