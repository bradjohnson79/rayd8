import { randomUUID } from 'node:crypto'

export const BATCH_MAX = 50
export const BATCH_PRESETS = [10, 25, 50] as const
export const TEST_CONCEPT_COUNT = 3
export const RECOMMENDED_TEST_CODES = ['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001'] as const

export type BatchStatus = 'queued' | 'running' | 'partially_completed' | 'completed' | 'failed' | 'cancelled'
export type BatchItemStatus = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled'
export type BatchMode = 'svg' | 'image'

export interface BatchItem {
  code: string
  status: BatchItemStatus
  error: string | null
  version: number | null
  transparencyOk: boolean | null
}

export interface FoundryBatch {
  id: string
  idempotencyKey: string
  quantity: number
  mode: BatchMode
  purpose: 'test' | 'bulk'
  quality: 'low' | 'medium' | 'high'
  status: BatchStatus
  items: BatchItem[]
  estimateLabel: 'estimate' | null
  estimatedUnitUsd: number | null
  liveImageCall: false
  imageAuthorized: boolean
}

export function batchStatus(items: BatchItem[]): BatchStatus {
  if (items.some((item) => item.status === 'running')) {
    return 'running'
  }
  if (items.some((item) => item.status === 'queued')) {
    return 'queued'
  }
  if (items.every((item) => item.status === 'cancelled')) {
    return 'cancelled'
  }
  if (items.every((item) => item.status === 'completed' || item.status === 'cancelled')) {
    return 'completed'
  }
  if (items.some((item) => item.status === 'completed') && items.some((item) => item.status === 'failed')) {
    return 'partially_completed'
  }
  if (items.every((item) => item.status === 'failed' || item.status === 'cancelled')) {
    return 'failed'
  }
  return 'completed'
}

export function createFoundryBatch(input: {
  batches: FoundryBatch[]
  idempotencyKey: string
  quantity: number
  mode: BatchMode
  codes: string[]
  spendConfirmed: boolean
  liveImageAuthorized: boolean
  estimatedUnitUsd: number | null
  purpose?: 'test' | 'bulk'
  quality?: 'low' | 'medium' | 'high'
}): { batch: FoundryBatch | null; error: string | null; liveImageCall: false } {
  const existing = input.batches.find((batch) => batch.idempotencyKey === input.idempotencyKey)
  if (existing) {
    return { batch: existing, error: null, liveImageCall: false }
  }
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > BATCH_MAX) {
    return { batch: null, error: `Batch quantity must be from 1 to ${BATCH_MAX}.`, liveImageCall: false }
  }
  if (input.batches.some((batch) => batch.status === 'queued' || batch.status === 'running')) {
    return { batch: null, error: 'Another batch is already running.', liveImageCall: false }
  }
  const threeSigilTest =
    input.mode === 'image' &&
    input.purpose === 'test' &&
    input.quantity === 3 &&
    input.codes.length === 3 &&
    (input.quality ?? 'low') === 'low' &&
    input.spendConfirmed &&
    input.liveImageAuthorized
  if (input.mode === 'image') {
    if (!input.spendConfirmed) {
      return { batch: null, error: 'Image generation requires an administrator cost confirmation.', liveImageCall: false }
    }
    if (!threeSigilTest) {
      return {
        batch: null,
        error: 'Live image generation is closed. A mock does not count as a live generation.',
        liveImageCall: false,
      }
    }
  }

  const codes = input.codes.slice(0, input.quantity)
  if (codes.length !== input.quantity) {
    return { batch: null, error: 'The batch needs one code per requested image.', liveImageCall: false }
  }

  const batch: FoundryBatch = {
    id: randomUUID(),
    idempotencyKey: input.idempotencyKey,
    quantity: input.quantity,
    mode: input.mode,
    purpose: input.purpose ?? 'bulk',
    quality: input.quality ?? 'low',
    status: 'queued',
    items: codes.map((code) => ({
      code,
      status: 'queued',
      error: null,
      version: null,
      transparencyOk: null,
    })),
    estimateLabel: input.estimatedUnitUsd === null ? null : 'estimate',
    estimatedUnitUsd: input.estimatedUnitUsd,
    liveImageCall: false,
    imageAuthorized: threeSigilTest,
  }
  return { batch, error: null, liveImageCall: false }
}

export function settleBatchItem(batch: FoundryBatch, code: string, result: { ok: boolean; error?: string; version?: number; transparencyOk?: boolean }) {
  const items = batch.items.map((item) => {
    if (item.code !== code || (item.status !== 'queued' && item.status !== 'running')) {
      return item
    }
    if (!result.ok) {
      return { ...item, status: 'failed' as const, error: result.error ?? 'Generation failed.', transparencyOk: result.transparencyOk ?? false }
    }
    return {
      ...item,
      status: 'completed' as const,
      error: null,
      version: result.version ?? 1,
      transparencyOk: result.transparencyOk ?? false,
    }
  })
  return { ...batch, items, status: batchStatus(items) }
}

export function cancelUnfinished(batch: FoundryBatch) {
  const items = batch.items.map((item) =>
    item.status === 'queued' || item.status === 'running' ? { ...item, status: 'cancelled' as const } : item,
  )
  return { ...batch, items, status: batchStatus(items) }
}

export function selectFoundryCodes(input: {
  catalog: Array<{ publicCode: string; domain: string; category: string }>
  generated: Array<{ publicCode: string; status: string; transparencyOk: boolean | null }>
  quantity: number
  domain?: string
  category?: string
  codes?: string[]
  source: 'uncreated' | 'failed' | 'selected'
}) {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > BATCH_MAX) {
    return { codes: [] as string[], error: `Batch quantity must be from 1 to ${BATCH_MAX}.` }
  }
  const pool = input.catalog.filter(
    (entry) => (!input.domain || entry.domain === input.domain) && (!input.category || entry.category === input.category),
  )
  let chosen: string[] = []
  if (input.source === 'selected') {
    const allowed = new Set(pool.map((entry) => entry.publicCode))
    chosen = (input.codes ?? []).filter((code) => allowed.has(code))
  } else if (input.source === 'failed') {
    const failed = new Set(
      input.generated.filter((entry) => entry.status === 'generation_failed' || entry.transparencyOk === false).map((entry) => entry.publicCode),
    )
    chosen = pool.filter((entry) => failed.has(entry.publicCode)).map((entry) => entry.publicCode)
  } else {
    const finished = new Set(input.generated.filter((entry) => entry.transparencyOk === true).map((entry) => entry.publicCode))
    chosen = pool.filter((entry) => !finished.has(entry.publicCode)).map((entry) => entry.publicCode)
  }
  const codes = [...new Set(chosen)].slice(0, input.quantity)
  if (codes.length !== input.quantity) {
    return { codes, error: `Only ${codes.length} matching concepts are available. The batch was not started.` }
  }
  return { codes, error: null }
}

export function reservedConceptCodes(batches: FoundryBatch[]) {
  return [...new Set(batches.flatMap((batch) => (
    batch.status === 'queued' || batch.status === 'running'
      ? batch.items.filter((item) => item.status === 'queued' || item.status === 'running').map((item) => item.code)
      : []
  )))]
}

export function selectRemainingConcepts(input: {
  catalog: string[]
  completed: string[]
  reserved: string[]
  quantity: number
  includeCompleted?: boolean
}) {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > BATCH_MAX) {
    return { codes: [] as string[], error: `Batch quantity must be from 1 to ${BATCH_MAX}.` }
  }
  const completed = new Set(input.completed)
  const reserved = new Set(input.reserved)
  const open = input.catalog.filter((code) => !reserved.has(code) && (input.includeCompleted || !completed.has(code)))
  const preferred = input.catalog.filter((code) => !reserved.has(code) && !completed.has(code))
  const codes = [...new Set(input.includeCompleted ? [...preferred, ...open] : preferred)].slice(0, input.quantity)
  if (codes.length !== input.quantity) {
    return { codes, error: `Only ${codes.length} concepts still need artwork. The batch was not started.` }
  }
  return { codes, error: null }
}

export function selectTestConcepts(catalogCodes: string[], codes: string[]) {
  if (codes.length !== TEST_CONCEPT_COUNT) {
    return { codes: [] as string[], error: `Choose exactly ${TEST_CONCEPT_COUNT} concepts.` }
  }
  if (new Set(codes).size !== TEST_CONCEPT_COUNT) {
    return { codes: [] as string[], error: 'The three concepts must be different.' }
  }
  const allowed = new Set(catalogCodes)
  const missing = codes.find((code) => !allowed.has(code))
  if (missing) {
    return { codes: [] as string[], error: `Unknown concept ${missing}.` }
  }
  return { codes, error: null }
}

export function planGenerateAll(input: {
  catalog: string[]
  completed: string[]
  reserved: string[]
}) {
  const completed = new Set(input.completed)
  const reserved = new Set(input.reserved)
  const remaining = input.catalog.filter((code) => !completed.has(code) && !reserved.has(code))
  const batches = remaining.length === 0 ? 0 : Math.ceil(remaining.length / BATCH_MAX)
  return {
    total: input.catalog.length,
    completed: input.catalog.filter((code) => completed.has(code)).length,
    remaining: input.catalog.filter((code) => !completed.has(code)).length,
    reserved: input.catalog.filter((code) => reserved.has(code) && !completed.has(code)).length,
    toGenerate: remaining.length,
    batches,
    codes: remaining,
  }
}

export interface EligibilityVersion {
  transparencyOk?: boolean | null
  reviewStatus?: string | null
  design?: { similarityWarnings?: unknown[] | null; similarityReviewed?: boolean | null } | null
}

export interface EligibilitySigil {
  publicCode: string
  status: string
  versions: EligibilityVersion[]
}

export function catalogEligibility(input: { catalog: string[]; sigils: EligibilitySigil[]; reserved: string[] }) {
  const reserved = new Set(input.reserved)
  const byCode = new Map(input.sigils.map((sigil) => [sigil.publicCode, sigil]))
  const counts = { none: 0, pendingClear: 0, pendingWarning: 0, failed: 0, approved: 0, published: 0, reserved: 0 }
  const queue: string[] = []
  for (const code of input.catalog) {
    const sigil = byCode.get(code)
    const latest = sigil?.versions.at(-1)
    const warnings = Array.isArray(latest?.design?.similarityWarnings) ? latest.design.similarityWarnings.length : 0
    let bucket: keyof typeof counts = 'none'
    if (sigil?.status === 'published') bucket = 'published'
    else if (sigil?.status === 'approved' || latest?.reviewStatus === 'approved') bucket = 'approved'
    else if (reserved.has(code)) bucket = 'reserved'
    else if (!sigil || sigil.versions.length === 0) bucket = 'none'
    else if (sigil.status === 'generation_failed' || latest?.transparencyOk === false || latest?.reviewStatus === 'failed') bucket = 'failed'
    else if (warnings > 0 && latest?.design?.similarityReviewed !== true) bucket = 'pendingWarning'
    else bucket = 'pendingClear'
    counts[bucket] += 1
    if (bucket === 'none' || bucket === 'failed' || bucket === 'pendingWarning') queue.push(code)
  }
  return { counts, queue }
}

export function retryUnfinished(batch: FoundryBatch) {
  const items = batch.items.map((item) =>
    item.status === 'failed' ? { ...item, status: 'queued' as const, error: null } : item,
  )
  return { ...batch, items, status: batchStatus(items) }
}
