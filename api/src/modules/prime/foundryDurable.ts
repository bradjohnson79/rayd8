import { readFileSync } from 'node:fs'
import { sql } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { env } from '../../env.js'
import { connectedBranchId } from '../../db/devWriteGuard.js'
import { BATCH_MAX, catalogEligibility } from './core/batches.js'
import { proposedCatalog } from './core/proposedCatalog.js'
import { designPlanFor, sixSigilDiversityProof } from './core/geometryFamilies.js'
import { FOUNDRY_IMAGE_MODEL } from './core/imagePlan.js'
import { agentKeyPresent } from './core/agentModel.js'
import { primeDevWriteAllowed } from './primeDevGuard.js'
import {
  applyFoundryRuntime,
  foundryRuntimeSnapshot,
  installDurableVersions,
  listFoundrySigils,
  rememberCodesApplied,
  foundrySettingsView,
} from './foundryState.js'

export interface ArtworkWrite {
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
  png: Buffer | null
  transparencyOk: boolean
  reviewStatus: 'pending' | 'approved' | 'rejected' | 'failed'
  generationSource: 'local_svg' | 'openai' | 'legacy_pilot'
  design: Record<string, unknown>
}

function readRows(result: unknown) {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows)) {
    return result.rows as Array<Record<string, unknown>>
  }
  return []
}

async function assertPrimeDev() {
  const branchId = await connectedBranchId()
  if (!primeDevWriteAllowed({ nodeEnv: env.NODE_ENV, primeEnabled: env.PRIME_ENABLED === 'true', branchId })) {
    throw new Error('Refusing Foundry persistence because the database is not the Prime development branch.')
  }
  if (!db) throw new Error('Database is not connected.')
  return db
}

export async function persistArtworkVersion(input: ArtworkWrite) {
  const database = await assertPrimeDev()
  const keywords = JSON.stringify(input.primaryKeywords)
  const synonyms = JSON.stringify(input.synonyms)
  const design = JSON.stringify(input.design)
  const report = JSON.stringify({ ok: input.transparencyOk })
  const pngHex = input.png ? input.png.toString('hex') : null
  await database.execute(sql`
    INSERT INTO prime_assumption_sigils (
      public_code, name, domain, category, description, assumption_statement,
      primary_keywords, synonyms, status, concept_status
    ) VALUES (
      ${input.publicCode}, ${input.name}, ${input.domain}, ${input.category}, ${input.description},
      ${input.assumptionStatement}, ${keywords}::jsonb, ${synonyms}::jsonb,
      'draft', 'approved_concept'
    )
    ON CONFLICT (public_code) DO UPDATE SET
      name = COALESCE(NULLIF(prime_assumption_sigils.name, ''), EXCLUDED.name),
      updated_at = now()
  `)
  const inserted = await database.execute(sql`
    INSERT INTO prime_sigil_assets (
      sigil_id, version, svg_hash, svg_text, png_storage_key, png_bytes, transparency_report,
      width, height, review_status, generation_source, design, codes_applied
    )
    SELECT id, ${input.version}, ${input.hash}, ${input.svg}, ${input.pngKey},
      CASE WHEN ${pngHex}::text IS NULL THEN NULL ELSE decode(${pngHex}, 'hex') END,
      ${report}::jsonb, 1024, 1024, ${input.reviewStatus}, ${input.generationSource}, ${design}::jsonb, false
    FROM prime_assumption_sigils
    WHERE public_code = ${input.publicCode}
    ON CONFLICT (sigil_id, version) DO NOTHING
    RETURNING version
  `)
  if (readRows(inserted).length === 0) {
    throw new Error(`Artwork version ${input.version} already exists for ${input.publicCode}. No version was overwritten.`)
  }
}

export async function persistReviewStatus(publicCode: string, status: 'approved' | 'rejected') {
  const database = await assertPrimeDev()
  await database.execute(sql`
    UPDATE prime_assumption_sigils
    SET status = ${status}, updated_at = now()
    WHERE public_code = ${publicCode} AND status <> 'published'
  `)
}

export async function syncAssetReview(publicCode: string, version: number, reviewStatus: string) {
  const database = await assertPrimeDev()
  await database.execute(sql`
    UPDATE prime_sigil_assets AS asset
    SET review_status = ${reviewStatus}, updated_at = now()
    FROM prime_assumption_sigils AS sigil
    WHERE asset.sigil_id = sigil.id
      AND sigil.public_code = ${publicCode}
      AND asset.version = ${version}
  `)
}

export async function persistReviewFocus(publicCode: string, version: number) {
  const database = await assertPrimeDev()
  await database.execute(sql`
    UPDATE prime_sigil_assets AS asset
    SET design = CASE
          WHEN asset.version = ${version} THEN jsonb_set(COALESCE(asset.design, '{}'::jsonb), '{reviewFocus}', 'true'::jsonb, true)
          ELSE COALESCE(asset.design, '{}'::jsonb) - 'reviewFocus'
        END,
        updated_at = now()
    FROM prime_assumption_sigils AS sigil
    WHERE asset.sigil_id = sigil.id AND sigil.public_code = ${publicCode}
  `)
}

export async function persistSimilarityReviewed(publicCode: string, version: number) {
  const database = await assertPrimeDev()
  await database.execute(sql`
    UPDATE prime_sigil_assets AS asset
    SET design = jsonb_set(COALESCE(asset.design, '{}'::jsonb), '{similarityReviewed}', 'true'::jsonb, true),
        updated_at = now()
    FROM prime_assumption_sigils AS sigil
    WHERE asset.sigil_id = sigil.id
      AND sigil.public_code = ${publicCode}
      AND asset.version = ${version}
  `)
}

export async function setCodesApplied(input: { publicCode: string; version: number; codesApplied: boolean; actorId: string | null }) {
  const database = await assertPrimeDev()
  const updated = await database.execute(sql`
    UPDATE prime_sigil_assets AS asset
    SET codes_applied = ${input.codesApplied},
        codes_applied_at = CASE WHEN ${input.codesApplied} THEN now() ELSE NULL END,
        codes_applied_by = CASE WHEN ${input.codesApplied} THEN ${input.actorId} ELSE NULL END,
        updated_at = now()
    FROM prime_assumption_sigils AS sigil
    WHERE asset.sigil_id = sigil.id
      AND sigil.public_code = ${input.publicCode}
      AND asset.version = ${input.version}
    RETURNING asset.version
  `)
  if (readRows(updated).length === 0) {
    return { error: 'That artwork version is not stored yet.' as const }
  }
  rememberCodesApplied(input.publicCode, input.version, input.codesApplied)
  await database.execute(sql`
    INSERT INTO prime_sigil_audit_events (actor_id, sigil_code, action, detail)
    VALUES (
      ${input.actorId},
      ${input.publicCode},
      'codes-applied',
      ${JSON.stringify({ version: input.version, codesApplied: input.codesApplied })}::jsonb
    )
  `)
  return { publicCode: input.publicCode, version: input.version, codesApplied: input.codesApplied }
}

export async function loadDurablePng(publicCode: string, version: number) {
  if (!db) return null
  const result = await db.execute(sql`
    SELECT encode(asset.png_bytes, 'hex') AS png_hex
    FROM prime_sigil_assets AS asset
    JOIN prime_assumption_sigils AS sigil ON sigil.id = asset.sigil_id
    WHERE sigil.public_code = ${publicCode} AND asset.version = ${version} AND asset.png_bytes IS NOT NULL
    LIMIT 1
  `)
  const hex = readRows(result)[0]?.png_hex
  return typeof hex === 'string' && hex.length > 0 ? Buffer.from(hex, 'hex') : null
}

export async function hydrateFoundryFromDatabase() {
  const database = await assertPrimeDev()
  const assets = await database.execute(sql`
    SELECT sigil.public_code, sigil.status, sigil.published_version,
      asset.version, asset.svg_text, asset.svg_hash, asset.png_storage_key,
      asset.transparency_report, asset.review_status, asset.generation_source,
      asset.design, asset.codes_applied, asset.created_at
    FROM prime_assumption_sigils AS sigil
    LEFT JOIN prime_sigil_assets AS asset ON asset.sigil_id = sigil.id
    WHERE asset.id IS NOT NULL OR sigil.status IN ('published', 'approved')
    ORDER BY sigil.public_code, asset.version
  `)
  const groups = new Map<string, { publicCode: string; status: string; publishedVersion: number | null; versions: Array<Record<string, unknown>> }>()
  for (const row of readRows(assets)) {
    const code = String(row.public_code)
    const group = groups.get(code) ?? {
      publicCode: code,
      status: String(row.status ?? 'draft'),
      publishedVersion: row.published_version == null ? null : Number(row.published_version),
      versions: [],
    }
    const report = row.transparency_report
    const transparencyOk = report && typeof report === 'object' && 'ok' in report ? (report as { ok?: boolean }).ok !== false : true
    const design = row.design && typeof row.design === 'object' ? row.design as Record<string, unknown> : {}
    if (row.version == null) {
      groups.set(code, group)
      continue
    }
    group.versions.push({
      version: Number(row.version),
      svg: String(row.svg_text ?? ''),
      hash: String(row.svg_hash ?? ''),
      pngKey: row.png_storage_key ? String(row.png_storage_key) : null,
      transparencyOk,
      reviewStatus: String(row.review_status ?? 'pending'),
      generationSource: String(row.generation_source ?? 'legacy_pilot'),
      codesApplied: row.codes_applied === true,
      createdAt: row.created_at ? String(row.created_at) : null,
      design: typeof design.primaryFamily === 'string' ? design : undefined,
    })
    groups.set(code, group)
  }
  installDurableVersions([...groups.values()].map((group) => ({
    publicCode: group.publicCode,
    status: group.status,
    publishedVersion: group.publishedVersion,
    versions: group.versions as never,
  })))
  const runtime = await database.execute(sql`
    SELECT daily_spend_limit_usd, unit_cost_assumption_usd, assumed_spend_usd
    FROM prime_foundry_runtime WHERE id = 'default'
  `)
  const settings = readRows(runtime)[0]
  if (settings) {
    applyFoundryRuntime({
      dailySpendLimitUsd: settings.daily_spend_limit_usd == null ? null : Number(settings.daily_spend_limit_usd),
      unitCostAssumptionUsd: settings.unit_cost_assumption_usd == null ? null : Number(settings.unit_cost_assumption_usd),
      assumedImageSpendUsd: Number(settings.assumed_spend_usd ?? 0),
    })
  }
  return { versions: [...groups.values()].reduce((sum, group) => sum + group.versions.length, 0) }
}

export async function saveFoundryRuntime() {
  const database = await assertPrimeDev()
  const snapshot = foundryRuntimeSnapshot()
  await database.execute(sql`
    INSERT INTO prime_foundry_runtime (id, daily_spend_limit_usd, unit_cost_assumption_usd, assumed_spend_usd)
    VALUES ('default', ${snapshot.dailySpendLimitUsd}, ${snapshot.unitCostAssumptionUsd}, ${snapshot.assumedImageSpendUsd})
    ON CONFLICT (id) DO UPDATE SET
      daily_spend_limit_usd = EXCLUDED.daily_spend_limit_usd,
      unit_cost_assumption_usd = EXCLUDED.unit_cost_assumption_usd,
      assumed_spend_usd = EXCLUDED.assumed_spend_usd,
      updated_at = now()
  `)
}

export function localGenerateAllReady() {
  return sixSigilDiversityProof(proposedCatalog())
}

export function paidGenerateAllBlocker() {
  if (env.PRIME_FOUNDRY_GENERATE_ALL !== 'true') {
    return 'Paid Generate All is not authorized. Set the server generate-all flag before a paid run. No job was created.'
  }
  if (!agentKeyPresent()) {
    return 'OpenAI credentials are missing. No paid job was created.'
  }
  if (foundrySettingsView().imageModel !== FOUNDRY_IMAGE_MODEL) {
    return 'The configured image model is not GPT Image 2. No paid job was created.'
  }
  if (foundrySettingsView().dailySpendLimitUsd == null) {
    return 'Set a daily spending cap before paid Generate All. No job was created.'
  }
  return null
}

export const CERTIFICATION_CONCEPTS = [
  'Airway Openness',
  'Nasal Clarity',
  'Rib Expansion',
  'Emotional Radiance',
  'Life Harmony',
  'Steady Pulse',
  'Deep Rest',
  'Mental Confidence',
  'Limb Warmth',
  'Blood Warmth',
  'Peripheral Flow',
  'Skin Warmth',
] as const

export const CANCEL_TEST_CONCEPTS = [
  'Quiet Inhale',
  'Exhale Length',
  'Breath Rhythm',
  'Lung Comfort',
] as const

export function namedConceptCodes(names: readonly string[]) {
  const catalog = proposedCatalog()
  const missing = names.filter((name) => !catalog.some((entry) => entry.name === name))
  if (missing.length > 0) {
    return { error: `These concepts are not in the catalog: ${missing.join(', ')}`, concepts: [] as Array<{ publicCode: string; name: string; domain: string; primaryFamily: string; secondaryFamily: string }> }
  }
  return {
    error: null,
    concepts: names.map((name) => {
      const concept = catalog.find((entry) => entry.name === name)!
      const plan = designPlanFor(concept)
      return {
        publicCode: concept.publicCode,
        name: concept.name,
        domain: concept.domain,
        primaryFamily: plan.primaryFamily,
        secondaryFamily: plan.secondaryFamily,
      }
    }),
  }
}

export function generateAllPreview(reserved: string[]) {
  const catalog = proposedCatalog().map((entry) => entry.publicCode)
  const eligibility = catalogEligibility({ catalog, sigils: listFoundrySigils(), reserved })
  const diversity = localGenerateAllReady()
  const plan = {
    total: catalog.length,
    completed: eligibility.counts.pendingClear + eligibility.counts.approved + eligibility.counts.published,
    remaining: eligibility.queue.length,
    reserved: eligibility.counts.reserved,
    toGenerate: eligibility.queue.length,
    batches: eligibility.queue.length === 0 ? 0 : Math.ceil(eligibility.queue.length / BATCH_MAX),
    codes: eligibility.queue,
    counts: eligibility.counts,
  }
  return {
    ...plan,
    batchSize: BATCH_MAX,
    model: FOUNDRY_IMAGE_MODEL,
    size: '1024x1024',
    quality: 'low',
    transparent: true,
    localReady: diversity.ok,
    localBlocker: diversity.ok ? null : diversity.reason,
    paidBlocker: paidGenerateAllBlocker(),
    estimate: foundrySettingsView().estimate,
  }
}

function usageOf(row: Record<string, unknown>) {
  const usage = row.usage
  return usage && typeof usage === 'object' ? usage as Record<string, unknown> : {}
}

export async function activeGenerateAll() {
  const database = await assertPrimeDev()
  const result = await database.execute(sql`
    SELECT id, idempotency_key, status, mode, usage, last_error
    FROM prime_sigil_jobs
    WHERE operation = 'generate_all'
    ORDER BY created_at DESC
    LIMIT 1
  `)
  const row = readRows(result)[0]
  if (!row) return null
  return {
    id: String(row.id),
    idempotencyKey: String(row.idempotency_key),
    status: String(row.status),
    mode: row.mode ? String(row.mode) : null,
    usage: usageOf(row),
    lastError: row.last_error ? String(row.last_error) : null,
  }
}

export async function createGenerateAll(input: { mode: 'svg' | 'image'; idempotencyKey: string; spendConfirmed: boolean; scope?: 'catalog' | 'certification' | 'cancel-test' }) {
  const database = await assertPrimeDev()
  const scope = input.scope ?? 'catalog'
  const existingKey = await database.execute(sql`
    SELECT id FROM prime_sigil_jobs WHERE idempotency_key = ${input.idempotencyKey} LIMIT 1
  `)
  if (readRows(existingKey).length > 0) {
    return { job: await activeGenerateAll(), created: false as const, error: null }
  }
  const active = await database.execute(sql`
    SELECT id FROM prime_sigil_jobs
    WHERE operation = 'generate_all' AND status IN ('pending', 'running', 'paused')
    LIMIT 1
  `)
  if (readRows(active).length > 0) {
    return { job: await activeGenerateAll(), created: false as const, error: 'A Generate All job is already active. No second run was created.' }
  }
  if (scope !== 'catalog' && input.mode !== 'svg') {
    return { job: null, created: false as const, error: 'The certification test is local SVG only. No paid job was created.' }
  }
  if (input.mode === 'svg') {
    const diversity = localGenerateAllReady()
    if (!diversity.ok) return { job: null, created: false as const, error: diversity.reason }
  } else {
    const blocker = paidGenerateAllBlocker()
    if (blocker) return { job: null, created: false as const, error: blocker }
    if (!input.spendConfirmed) return { job: null, created: false as const, error: 'Paid Generate All requires cost confirmation. No job was created.' }
  }
  const preview = generateAllPreview([])
  const named = scope === 'catalog' ? null : namedConceptCodes(scope === 'certification' ? CERTIFICATION_CONCEPTS : CANCEL_TEST_CONCEPTS)
  if (named?.error) return { job: null, created: false as const, error: named.error }
  const published = named
    ? readRows(await database.execute(sql`
        SELECT public_code FROM prime_assumption_sigils
        WHERE public_code IN (${sql.join(named.concepts.map((entry) => sql`${entry.publicCode}`), sql`, `)})
          AND status = 'published'
      `))
    : []
  if (published.length > 0) {
    return { job: null, created: false as const, error: 'A certification concept is already published. No job was created.' }
  }
  const codes = named ? named.concepts.map((entry) => entry.publicCode) : preview.codes
  if (codes.length === 0) {
    return { job: null, created: false as const, error: 'No concepts still need artwork. No job was created.' }
  }
  const usage = {
    ...preview,
    scope,
    codes,
    names: named?.concepts.map((entry) => entry.name) ?? undefined,
    families: named?.concepts ?? undefined,
    toGenerate: codes.length,
    batches: Math.ceil(codes.length / BATCH_MAX),
    paceMs: scope === 'catalog' ? 0 : 1600,
    failOnce: scope === 'catalog' ? [] : [[...codes].sort()[1] ?? codes[0]],
    failOnceUsed: [] as string[],
    processed: 0,
    generated: 0,
    failed: 0,
    awaitingReview: 0,
    currentBatch: 1,
    spentUsd: 0,
  }
  const inserted = await database.execute(sql`
    INSERT INTO prime_sigil_jobs (idempotency_key, sigil_code, operation, status, mode, usage)
    VALUES (${input.idempotencyKey}, '__catalog__', 'generate_all', 'pending', ${input.mode}, ${JSON.stringify(usage)}::jsonb)
    RETURNING id
  `)
  const jobId = String(readRows(inserted)[0]?.id ?? '')
  for (let offset = 0; offset < codes.length; offset += BATCH_MAX) {
    const slice = codes.slice(offset, offset + BATCH_MAX)
    const batch = await database.execute(sql`
      INSERT INTO prime_sigil_batches (idempotency_key, quantity, mode, status, parent_job_id, purpose, quality)
      VALUES (${`${input.idempotencyKey}:batch:${offset / BATCH_MAX}`}, ${slice.length}, ${input.mode}, 'queued', ${jobId}::uuid, 'generate_all', 'low')
      RETURNING id
    `)
    const batchId = String(readRows(batch)[0]?.id ?? '')
    for (const code of slice) {
      await database.execute(sql`
        INSERT INTO prime_sigil_batch_items (batch_id, sigil_code, status)
        VALUES (${batchId}::uuid, ${code}, 'queued')
      `)
    }
  }
  return { job: await activeGenerateAll(), created: true as const, error: null }
}

export async function controlGenerateAll(action: 'pause' | 'resume' | 'cancel' | 'retry') {
  const database = await assertPrimeDev()
  const current = await activeGenerateAll()
  if (!current) return { error: 'No Generate All job exists.' as const, job: null }
  if (action === 'pause') {
    await database.execute(sql`UPDATE prime_sigil_jobs SET status = 'paused', updated_at = now() WHERE id = ${current.id}::uuid AND status IN ('pending', 'running')`)
  }
  if (action === 'resume') {
    await database.execute(sql`UPDATE prime_sigil_jobs SET status = 'pending', updated_at = now() WHERE id = ${current.id}::uuid AND status = 'paused'`)
  }
  if (action === 'cancel') {
    await database.execute(sql`
      UPDATE prime_sigil_batch_items AS item
      SET status = 'cancelled'
      FROM prime_sigil_batches AS batch
      WHERE item.batch_id = batch.id AND batch.parent_job_id = ${current.id}::uuid AND item.status = 'queued'
    `)
    await database.execute(sql`UPDATE prime_sigil_jobs SET status = 'cancelled', updated_at = now() WHERE id = ${current.id}::uuid`)
  }
  if (action === 'retry') {
    const failed = await database.execute(sql`
      SELECT count(*)::int AS failed
      FROM prime_sigil_batch_items AS item
      JOIN prime_sigil_batches AS batch ON batch.id = item.batch_id
      WHERE batch.parent_job_id = ${current.id}::uuid AND item.status = 'failed'
    `)
    const count = Number(readRows(failed)[0]?.failed ?? 0)
    await database.execute(sql`
      UPDATE prime_sigil_batch_items AS item
      SET status = 'queued', error = NULL
      FROM prime_sigil_batches AS batch
      WHERE item.batch_id = batch.id AND batch.parent_job_id = ${current.id}::uuid AND item.status = 'failed'
    `)
    await database.execute(sql`UPDATE prime_sigil_jobs SET status = 'pending', updated_at = now() WHERE id = ${current.id}::uuid`)
    return { job: await activeGenerateAll(), error: null, retryCount: count }
  }
  return { job: await activeGenerateAll(), error: null }
}

export async function nextGenerateAllItem() {
  const database = await assertPrimeDev()
  const job = await database.execute(sql`
    SELECT id, mode FROM prime_sigil_jobs
    WHERE operation = 'generate_all' AND status IN ('pending', 'running')
    ORDER BY created_at DESC LIMIT 1
  `)
  const parent = readRows(job)[0]
  if (!parent) return null
  await database.execute(sql`UPDATE prime_sigil_jobs SET status = 'running', updated_at = now() WHERE id = ${String(parent.id)}::uuid`)
  const item = await database.execute(sql`
    SELECT item.id, item.sigil_code, batch.id AS batch_id
    FROM prime_sigil_batch_items AS item
    JOIN prime_sigil_batches AS batch ON batch.id = item.batch_id
    WHERE batch.parent_job_id = ${String(parent.id)}::uuid AND item.status = 'queued'
    ORDER BY item.sigil_code
    LIMIT 1
  `)
  const next = readRows(item)[0]
  if (!next) {
    const failed = await database.execute(sql`
      SELECT count(*)::int AS failed
      FROM prime_sigil_batch_items AS item
      JOIN prime_sigil_batches AS batch ON batch.id = item.batch_id
      WHERE batch.parent_job_id = ${String(parent.id)}::uuid AND item.status = 'failed'
    `)
    const failedCount = Number(readRows(failed)[0]?.failed ?? 0)
    const status = failedCount > 0 ? 'needs_attention' : 'completed'
    await database.execute(sql`UPDATE prime_sigil_jobs SET status = ${status}, updated_at = now() WHERE id = ${String(parent.id)}::uuid`)
    return null
  }
  await database.execute(sql`UPDATE prime_sigil_batch_items SET status = 'running' WHERE id = ${String(next.id)}::uuid`)
  return { jobId: String(parent.id), itemId: String(next.id), code: String(next.sigil_code), mode: String(parent.mode ?? 'svg') }
}

export async function settleGenerateAllItem(input: { jobId: string; itemId: string; ok: boolean; version: number | null; error: string | null; transparencyOk: boolean }) {
  const database = await assertPrimeDev()
  await database.execute(sql`
    UPDATE prime_sigil_batch_items
    SET status = ${input.ok ? 'completed' : 'failed'}, error = ${input.error}, version = ${input.version}, transparency_ok = ${input.transparencyOk}
    WHERE id = ${input.itemId}::uuid
  `)
  const counts = await database.execute(sql`
    SELECT
      count(*) FILTER (WHERE item.status IN ('completed', 'failed', 'cancelled'))::int AS processed,
      count(*) FILTER (WHERE item.status = 'completed')::int AS generated,
      count(*) FILTER (WHERE item.status = 'failed')::int AS failed
    FROM prime_sigil_batch_items AS item
    JOIN prime_sigil_batches AS batch ON batch.id = item.batch_id
    WHERE batch.parent_job_id = ${input.jobId}::uuid
  `)
  const row = readRows(counts)[0] ?? {}
  await database.execute(sql`
    UPDATE prime_sigil_jobs
    SET usage = usage || ${JSON.stringify({
      processed: Number(row.processed ?? 0),
      generated: Number(row.generated ?? 0),
      failed: Number(row.failed ?? 0),
      awaitingReview: Number(row.generated ?? 0),
    })}::jsonb,
    updated_at = now()
    WHERE id = ${input.jobId}::uuid
  `)
}

export async function pendingGenerateAllPace() {
  if (!db) return 0
  const result = await db.execute(sql`
    SELECT usage FROM prime_sigil_jobs
    WHERE operation = 'generate_all' AND status IN ('pending', 'running')
    ORDER BY created_at DESC
    LIMIT 1
  `)
  const pace = Number(usageOf(readRows(result)[0] ?? {}).paceMs ?? 0)
  return Number.isFinite(pace) && pace > 0 ? Math.min(pace, 5000) : 0
}

export async function takeInjectedFailure(jobId: string, code: string) {
  const database = await assertPrimeDev()
  const result = await database.execute(sql`SELECT usage FROM prime_sigil_jobs WHERE id = ${jobId}::uuid`)
  const usage = usageOf(readRows(result)[0] ?? {})
  const failOnce = Array.isArray(usage.failOnce) ? usage.failOnce.map(String) : []
  const used = Array.isArray(usage.failOnceUsed) ? usage.failOnceUsed.map(String) : []
  if (!failOnce.includes(code) || used.includes(code)) return null
  await database.execute(sql`
    UPDATE prime_sigil_jobs
    SET usage = usage || ${JSON.stringify({ failOnceUsed: [...used, code] })}::jsonb,
        updated_at = now()
    WHERE id = ${jobId}::uuid
  `)
  return 'Certification failure injected once. Retry stores the artwork. OpenAI was not called.'
}

export async function listDurableBatches() {
  if (!db) return []
  const result = await db.execute(sql`
    SELECT batch.id, batch.mode, batch.quantity, job.status AS job_status,
           item.sigil_code, item.status AS item_status, item.error
    FROM prime_sigil_batches AS batch
    JOIN prime_sigil_jobs AS job ON job.id = batch.parent_job_id
    LEFT JOIN prime_sigil_batch_items AS item ON item.batch_id = batch.id
    WHERE job.operation = 'generate_all'
    ORDER BY job.created_at DESC, item.sigil_code
  `)
  const groups = new Map<string, { id: string; status: string; mode: string; quantity: number; items: Array<{ code: string; status: string; error: string | null }> }>()
  for (const row of readRows(result)) {
    const id = String(row.id)
    const group = groups.get(id) ?? {
      id,
      status: String(row.job_status),
      mode: String(row.mode),
      quantity: Number(row.quantity ?? 0),
      items: [],
    }
    if (row.sigil_code) {
      group.items.push({
        code: String(row.sigil_code),
        status: String(row.item_status),
        error: row.error ? String(row.error) : null,
      })
    }
    groups.set(id, group)
  }
  return [...groups.values()]
}

export async function controlDurableBatch(batchId: string, action: 'cancel' | 'retry') {
  if (!/^[0-9a-f-]{36}$/i.test(batchId)) return null
  const database = await assertPrimeDev()
  const found = await database.execute(sql`
    SELECT id, parent_job_id FROM prime_sigil_batches WHERE id = ${batchId}::uuid
  `)
  const batch = readRows(found)[0]
  if (!batch) return null
  const jobId = String(batch.parent_job_id)
  if (action === 'cancel') {
    await database.execute(sql`
      UPDATE prime_sigil_batch_items SET status = 'cancelled'
      WHERE batch_id = ${batchId}::uuid AND status = 'queued'
    `)
    await database.execute(sql`
      UPDATE prime_sigil_jobs SET status = 'cancelled', updated_at = now()
      WHERE id = ${jobId}::uuid AND status IN ('pending', 'running', 'paused')
    `)
  } else {
    await database.execute(sql`
      UPDATE prime_sigil_batch_items SET status = 'queued', error = NULL
      WHERE batch_id = ${batchId}::uuid AND status = 'failed'
    `)
    await database.execute(sql`
      UPDATE prime_sigil_jobs SET status = 'pending', updated_at = now()
      WHERE id = ${jobId}::uuid
    `)
  }
  return { id: batchId, action }
}

export function migrationSql() {
  return readFileSync(new URL('../../../drizzle/0027_prime_foundry_durable.sql', import.meta.url), 'utf8')
}
