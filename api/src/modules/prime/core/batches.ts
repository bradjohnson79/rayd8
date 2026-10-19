import { randomUUID } from 'node:crypto'

export const BATCH_MAX = 50
export const BATCH_PRESETS = [10, 25, 50] as const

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
  status: BatchStatus
  items: BatchItem[]
  estimateLabel: 'estimate' | null
  estimatedUnitUsd: number | null
  liveImageCall: false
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
  if (input.mode === 'image') {
    if (!input.spendConfirmed) {
      return { batch: null, error: 'Image generation requires an administrator cost confirmation.', liveImageCall: false }
    }
    if (!input.liveImageAuthorized) {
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

export function retryUnfinished(batch: FoundryBatch) {
  const items = batch.items.map((item) =>
    item.status === 'failed' ? { ...item, status: 'queued' as const, error: null } : item,
  )
  return { ...batch, items, status: batchStatus(items) }
}
