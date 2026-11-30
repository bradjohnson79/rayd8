import { sql } from 'drizzle-orm'
import { db } from '../../db/client.js'
import { env } from '../../env.js'
import { isPrimeEnabled } from './core/access.js'
import { publishedPilotSigils, type PilotSigil } from './core/catalog.js'
import { primePrescriptionSchema, type PrimePrescription } from './core/prescription.js'
import { publishedFoundrySigils } from './foundryState.js'
import { missingSigilCodes, primeDevWriteAllowed, readBranchId } from './primeDevGuard.js'

export interface SavedSessionRecord {
  id: string
  name: string
  updatedAt: string
  intention: string
  prescription: PrimePrescription
  warnings: string[]
}

function publishedCodes(rows: Array<{ public_code?: string }>) {
  const fromDb = rows.map((row) => row.public_code).filter((code): code is string => Boolean(code))
  return new Set(fromDb.length > 0 ? fromDb : publishedPilotSigils().map((sigil) => sigil.publicCode))
}

export async function primeDevConnected() {
  if (!db || env.NODE_ENV === 'production' || !isPrimeEnabled(env)) {
    return false
  }
  try {
    const result = await db.execute(sql`SELECT current_setting('neon.branch_id', true) AS branch_id`)
    return primeDevWriteAllowed({
      nodeEnv: env.NODE_ENV,
      primeEnabled: true,
      branchId: readBranchId(result),
    })
  } catch {
    return false
  }
}

async function publishedSet() {
  if (!db || !(await primeDevConnected())) {
    return new Set(publishedPilotSigils().map((sigil) => sigil.publicCode))
  }
  const result = await db.execute(sql`SELECT public_code FROM prime_assumption_sigils WHERE status = 'published'`)
  const record = result as { rows?: unknown } | unknown[] | null
  const rows = Array.isArray(record) ? record : record && Array.isArray(record.rows) ? record.rows : []
  return publishedCodes(Array.isArray(rows) ? (rows as Array<{ public_code?: string }>) : [])
}

function referralCode(userId: string) {
  const compact = userId.replace(/[^a-zA-Z0-9]/g, '').slice(-12)
  return `P${compact}`.slice(0, 16)
}

async function ensureOwner(userId: string) {
  if (!db) {
    return
  }
  const email = `${userId.toLowerCase()}@example.com`
  await db.execute(sql`
    INSERT INTO users (id, email, normalized_email, referral_code, role, plan)
    VALUES (${userId}, ${email}, ${email}, ${referralCode(userId)}, 'member', 'free')
    ON CONFLICT (id) DO NOTHING
  `)
}

function unwrap(value: unknown) {
  if (!value || typeof value !== 'object') {
    return null
  }
  const record = value as { schemaVersion?: number; intention?: string; prescription?: unknown }
  const source = record.schemaVersion === 1 && record.prescription ? record.prescription : value
  const parsed = primePrescriptionSchema.safeParse(source)
  if (!parsed.success) {
    return null
  }
  return {
    intention: typeof record.intention === 'string' ? record.intention : parsed.data.intention,
    prescription: parsed.data,
  }
}

export async function listSavedSessions(userId: string): Promise<SavedSessionRecord[] | null> {
  if (!db || !(await primeDevConnected())) {
    return null
  }
  const result = await db.execute(sql`
    SELECT id, name, prescription, updated_at
    FROM prime_session_prescriptions
    WHERE user_id = ${userId}
    ORDER BY updated_at DESC
  `)
  const rows = (Array.isArray(result) ? result : []) as Array<{
    id: string
    name: string
    prescription: unknown
    updated_at: string
  }>
  const allowed = await publishedSet()
  return rows.flatMap((row) => {
    const body = unwrap(row.prescription)
    if (!body) {
      return []
    }
    return [
      {
        id: row.id,
        name: row.name,
        updatedAt: row.updated_at,
        intention: body.intention,
        prescription: body.prescription,
        warnings: missingSigilCodes(body.prescription, allowed),
      },
    ]
  })
}

export async function readSavedSession(userId: string, sessionId: string) {
  const sessions = await listSavedSessions(userId)
  if (!sessions) {
    return null
  }
  return sessions.find((session) => session.id === sessionId) ?? { missing: true as const }
}

export function selectableWindow(offset?: number, limit?: number) {
  const pageSize = Math.min(100, Math.max(1, Math.floor(limit ?? 48)))
  const start = Math.max(0, Math.floor(offset ?? 0))
  return { start, pageSize }
}

export async function selectableSigils(query: string, domain?: string, offset?: number, limit?: number) {
  const needle = query.trim().toLowerCase()
  const { start, pageSize } = selectableWindow(offset, limit)
  const local = publishedPilotSigils().filter((sigil) => {
    if (domain && sigil.domain !== domain) {
      return false
    }
    if (!needle) {
      return true
    }
    return [sigil.name, sigil.description, sigil.category, ...sigil.primaryKeywords].join(' ').toLowerCase().includes(needle)
  })
  const localPage = () => ({ sigils: local.slice(start, start + pageSize).map(presentSigil), total: local.length })
  if (!db || !(await primeDevConnected())) {
    return localPage()
  }
  try {
    const pattern = `%${needle.replace(/[%_]/g, '')}%`
    const where = sql`
      WHERE status = 'published'
      AND (${domain ?? ''} = '' OR domain = ${domain ?? ''})
      AND (
        ${needle} = ''
        OR name ILIKE ${pattern}
        OR description ILIKE ${pattern}
        OR primary_keywords::text ILIKE ${pattern}
      )
    `
    const counted = await db.execute(sql`SELECT count(*)::int AS total FROM prime_assumption_sigils ${where}`)
    const total = Number(sqlRows<{ total: number }>(counted)[0]?.total ?? 0)
    const result = await db.execute(sql`
      SELECT public_code, name, description, domain, category, primary_keywords
      FROM prime_assumption_sigils
      ${where}
      ORDER BY name
      LIMIT ${pageSize}
      OFFSET ${start}
    `)
    const rows = sqlRows<{
      public_code: string
      name: string
      description: string
      domain: string
      category: string
      primary_keywords: string[]
    }>(result)
    return {
      total,
      sigils: rows.map((row) => ({
        publicCode: row.public_code,
        name: row.name,
        description: row.description,
        domain: row.domain,
        category: row.category,
        status: 'published' as const,
        keywords: Array.isArray(row.primary_keywords) ? row.primary_keywords : [],
      })),
    }
  } catch {
    return localPage()
  }
}

function sqlRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) {
    return result as T[]
  }
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows)) {
    return result.rows as T[]
  }
  return []
}

function asDomain(value: string): PilotSigil['domain'] | null {
  if (value === 'physical' || value === 'emotional' || value === 'mental' || value === 'causal') {
    return value
  }
  return null
}

function memoryCatalog(): PilotSigil[] {
  return publishedFoundrySigils().flatMap((sigil) => {
    const domain = asDomain(sigil.domain)
    if (!domain) {
      return []
    }
    return [
      {
        publicCode: sigil.publicCode,
        name: sigil.name,
        domain,
        category: sigil.category,
        description: sigil.description,
        assumptionStatement: sigil.assumptionStatement,
        primaryKeywords: sigil.primaryKeywords,
        secondaryKeywords: sigil.secondaryKeywords,
        semanticTags: sigil.semanticTags,
        synonyms: sigil.synonyms,
        relatedCodes: sigil.relatedCodes,
        status: 'published' as const,
      },
    ]
  })
}

export async function publishedAgentCatalog(): Promise<PilotSigil[]> {
  const memory = memoryCatalog()
  if (!db || !(await primeDevConnected())) {
    return memory
  }
  try {
    const result = await db.execute(sql`
      SELECT public_code, name, domain, category, description, assumption_statement, primary_keywords,
             secondary_keywords, semantic_tags, synonyms, related_codes
      FROM prime_assumption_sigils
      WHERE status = 'published'
    `)
    const rows = sqlRows<Record<string, unknown>>(result)
    const fromDb = rows.flatMap((row) => {
      const domain = asDomain(String(row.domain ?? ''))
      if (!domain || typeof row.public_code !== 'string' || typeof row.name !== 'string') {
        return []
      }
      const list = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [])
      return [
        {
          publicCode: row.public_code,
          name: row.name,
          domain,
          category: typeof row.category === 'string' ? row.category : domain,
          description: typeof row.description === 'string' ? row.description : '',
          assumptionStatement: typeof row.assumption_statement === 'string' ? row.assumption_statement : '',
          primaryKeywords: list(row.primary_keywords),
          secondaryKeywords: list(row.secondary_keywords),
          semanticTags: list(row.semantic_tags),
          synonyms: list(row.synonyms),
          relatedCodes: list(row.related_codes),
          status: 'published' as const,
        },
      ]
    })
    if (fromDb.length === 0) {
      return memory
    }
    return fromDb
  } catch {
    return memory
  }
}

function presentSigil(sigil: ReturnType<typeof publishedPilotSigils>[number]) {
  return {
    publicCode: sigil.publicCode,
    name: sigil.name,
    description: sigil.description,
    domain: sigil.domain,
    category: sigil.category,
    keywords: sigil.primaryKeywords,
  }
}

export async function saveSession(userId: string, name: string, prescription: PrimePrescription) {
  if (!db || !(await primeDevConnected())) {
    return { error: 'unavailable' as const }
  }
  const allowed = await publishedSet()
  const missing = missingSigilCodes(prescription, allowed)
  if (missing.length > 0) {
    return { error: 'missing' as const, missing }
  }
  await ensureOwner(userId)
  const envelope = { schemaVersion: 1, intention: prescription.intention, prescription }
  const inserted = await db.execute(sql`
    INSERT INTO prime_session_prescriptions (user_id, name, prescription)
    VALUES (${userId}, ${name}, ${JSON.stringify(envelope)}::jsonb)
    RETURNING id, updated_at
  `)
  const row = (Array.isArray(inserted) ? inserted[0] : null) as { id?: string; updated_at?: string } | null
  return { id: row?.id ?? null, updatedAt: row?.updated_at ?? null }
}
