import { sql } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { assertDevelopmentDatabaseWritable, connectedBranchId } from '../../db/devWriteGuard.js'
import { env } from '../../env.js'
import { PILOT_SIGILS, renderPilotSigil } from './core/catalog.js'
import { primeDevWriteAllowed } from './primeDevGuard.js'
import { foundryJobKey } from './core/jobs.js'
import { hashEmbedding } from './core/retrieval.js'
import { designSpecFromCode } from './core/svg.js'

export const PRODUCTION_BRANCH_ID = 'br-dark-tooth-akeka7zu'

export function assertPrimeDevTarget(input: {
  nodeEnv: string | undefined
  primeEnabled: boolean
  targetName: string | undefined
  branchId: string | undefined
}) {
  if (input.nodeEnv === 'production') {
    throw new Error('Refusing Prime persistence while NODE_ENV is production.')
  }
  if (!input.primeEnabled) {
    throw new Error('Refusing Prime persistence while Prime is disabled.')
  }
  if (input.targetName !== 'prime-dev') {
    throw new Error('Refusing Prime persistence because the connected database is not prime-dev.')
  }
  if (!input.branchId || input.branchId === PRODUCTION_BRANCH_ID || !input.branchId.startsWith('br-')) {
    throw new Error('Refusing Prime persistence because the branch id is missing or is production.')
  }
}

export function pilotSeedRows() {
  return PILOT_SIGILS.map((sigil) => {
    const rendered = renderPilotSigil(sigil)
    return {
      publicCode: sigil.publicCode,
      name: sigil.name,
      domain: sigil.domain,
      category: sigil.category,
      description: sigil.description,
      assumptionStatement: sigil.assumptionStatement,
      primaryKeywords: sigil.primaryKeywords,
      secondaryKeywords: sigil.secondaryKeywords,
      semanticTags: sigil.semanticTags,
      synonyms: sigil.synonyms,
      relatedCodes: sigil.relatedCodes,
      designSpec: designSpecFromCode(sigil.publicCode, sigil.domain),
      status: sigil.status,
      publishedVersion: sigil.status === 'published' ? 1 : null,
      embedding: hashEmbedding(
        [sigil.name, sigil.description, ...sigil.primaryKeywords, ...sigil.synonyms].join(' '),
      ),
      svg: rendered.svg,
      svgHash: rendered.hash,
    }
  })
}

export function completedJobKey(code: string) {
  return foundryJobKey(code, 1, 'generate', 0)
}

function publishedArtworkFromRow(row: Record<string, unknown> | undefined) {
  if (!row || typeof row.svg_text !== 'string' || !row.svg_text.includes('<svg')) return null
  const report = row.transparency_report
  const transparencyOk = report && typeof report === 'object' && 'ok' in report ? (report as { ok?: boolean }).ok !== false : true
  return {
    status: 'published' as const,
    publishedVersion: Number(row.published_version),
    version: Number(row.version),
    svg: row.svg_text,
    pngKey: row.png_storage_key ? String(row.png_storage_key) : null,
    transparencyOk,
  }
}

function artworkRows(result: unknown) {
  const rows = Array.isArray(result) ? result : (result as { rows?: Array<Record<string, unknown>> }).rows
  return rows?.[0] as Record<string, unknown> | undefined
}

export async function loadPublishedArtwork(publicCode: string) {
  if (!db) return null
  try {
    const result = await db.execute(sql`
      SELECT s.status, s.published_version, a.version, a.svg_text, a.png_storage_key, a.transparency_report
      FROM prime_assumption_sigils s
      JOIN prime_sigil_assets a ON a.sigil_id = s.id AND a.version = s.published_version
      WHERE s.public_code = ${publicCode} AND s.status = 'published'
      LIMIT 1
    `)
    return publishedArtworkFromRow(artworkRows(result))
  } catch {
    try {
      const result = await db.execute(sql`
        SELECT s.status, s.published_version, a.version, a.svg_text
        FROM prime_assumption_sigils s
        JOIN prime_sigil_assets a ON a.sigil_id = s.id AND a.version = s.published_version
        WHERE s.public_code = ${publicCode} AND s.status = 'published'
        LIMIT 1
      `)
      return publishedArtworkFromRow(artworkRows(result))
    } catch {
      return null
    }
  }
}

export async function persistedCompletedCodes() {
  const branchId = await connectedBranchId()
  if (!primeDevWriteAllowed({ nodeEnv: env.NODE_ENV, primeEnabled: env.PRIME_ENABLED === 'true', branchId })) {
    throw new Error('Refusing progress calculation because the database is not the Prime development branch.')
  }
  if (!db) throw new Error('Database is not connected.')
  const result = await db.execute(sql`
    SELECT public_code
    FROM prime_assumption_sigils
    WHERE status IN ('approved', 'published')
  `)
  return readRows(result).map((row) => String(row.public_code))
}

export async function markCatalogApprovedForGeneration(entries: Array<{
  publicCode: string
  name: string
  domain: string
  category: string
  description: string
  assumptionStatement: string
  primaryKeywords: string[]
  synonyms: string[]
}>) {
  const branchId = await connectedBranchId()
  if (!primeDevWriteAllowed({ nodeEnv: env.NODE_ENV, primeEnabled: env.PRIME_ENABLED === 'true', branchId })) {
    throw new Error('Refusing concept approval because the database is not the Prime development branch.')
  }
  if (!db) throw new Error('Database is not connected.')
  const before = await db.execute(sql`
    SELECT public_code, status, published_version
    FROM prime_assumption_sigils
    WHERE status <> 'draft' OR published_version IS NOT NULL
    ORDER BY public_code
  `)
  const beforeRows = readRows(before)
  await db.transaction(async (tx) => {
    for (const entry of entries) {
      await tx.execute(sql`
        INSERT INTO prime_assumption_sigils (
          public_code, name, domain, category, description, assumption_statement,
          primary_keywords, synonyms, status, concept_status
        ) VALUES (
          ${entry.publicCode}, ${entry.name}, ${entry.domain}, ${entry.category}, ${entry.description},
          ${entry.assumptionStatement}, ${JSON.stringify(entry.primaryKeywords)}::jsonb, ${JSON.stringify(entry.synonyms)}::jsonb,
          'draft', 'approved_concept'
        )
        ON CONFLICT (public_code) DO UPDATE SET
          concept_status = 'approved_concept',
          updated_at = now()
      `)
    }
  })
  const after = await db.execute(sql`
    SELECT public_code, status, published_version
    FROM prime_assumption_sigils
    WHERE status <> 'draft' OR published_version IS NOT NULL
    ORDER BY public_code
  `)
  const afterRows = readRows(after)
  if (JSON.stringify(beforeRows) !== JSON.stringify(afterRows)) {
    throw new Error('Concept approval changed existing artwork rows. The development catalog write is not safe to continue.')
  }
  const approved = await db.execute(sql`
    SELECT count(*)::int AS concepts
    FROM prime_assumption_sigils
    WHERE concept_status = 'approved_concept'
  `)
  const countRow = readRows(approved)[0]
  return { concepts: Number(countRow?.concepts ?? 0), artworkRowsUnchanged: beforeRows.length }
}

function readRows(result: unknown) {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows)) {
    return result.rows as Array<Record<string, unknown>>
  }
  return []
}

export async function persistPublishedSigil(input: {
  publicCode: string
  name: string
  domain: string
  category: string
  description: string
  assumptionStatement: string
  primaryKeywords: string[]
  synonyms: string[]
  version: number
  svg: string
  hash: string
  pngKey: string | null
  transparencyOk: boolean | null
  width: number
  height: number
}) {
  if (input.transparencyOk === false) {
    throw new Error('A failed transparency check cannot be stored as published.')
  }
  await assertDevelopmentDatabaseWritable()
  if (!db) {
    throw new Error('Database is not connected.')
  }
  const keywords = JSON.stringify(input.primaryKeywords)
  const synonyms = JSON.stringify(input.synonyms)
  const report = JSON.stringify({ ok: true })
  await db.execute(sql`
    INSERT INTO prime_assumption_sigils (
      public_code, name, domain, category, description, assumption_statement,
      primary_keywords, synonyms, status, concept_status, published_version
    ) VALUES (
      ${input.publicCode}, ${input.name}, ${input.domain}, ${input.category}, ${input.description},
      ${input.assumptionStatement}, ${keywords}::jsonb, ${synonyms}::jsonb,
      'published', 'approved_concept', ${input.version}
    )
    ON CONFLICT (public_code) DO UPDATE SET
      name = EXCLUDED.name,
      description = EXCLUDED.description,
      assumption_statement = EXCLUDED.assumption_statement,
      primary_keywords = EXCLUDED.primary_keywords,
      synonyms = EXCLUDED.synonyms,
      status = 'published',
      concept_status = 'approved_concept',
      published_version = EXCLUDED.published_version,
      updated_at = now()
  `)
  await db.execute(sql`
    INSERT INTO prime_sigil_assets (sigil_id, version, svg_hash, svg_text, png_storage_key, transparency_report, width, height)
    SELECT id, ${input.version}, ${input.hash}, ${input.svg}, ${input.pngKey}, ${report}::jsonb, ${input.width}, ${input.height}
    FROM prime_assumption_sigils
    WHERE public_code = ${input.publicCode}
    ON CONFLICT (sigil_id, version) DO NOTHING
  `)
}
