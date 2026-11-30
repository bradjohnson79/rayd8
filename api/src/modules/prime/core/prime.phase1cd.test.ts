import { describe, expect, it } from 'vitest'
import { PILOT_SIGILS } from './catalog.js'
import { DOMAIN_TARGETS, FULL_CATALOG_TARGET, validateFullCatalogCounts, validateSigilManifest } from './manifest.js'
import { catalogCompleteness, CATALOG_APPROVAL, proposedCatalog } from './proposedCatalog.js'
import { createFoundryBatch, cancelUnfinished, retryUnfinished, settleBatchItem } from './batches.js'
import { inspectAlpha, localSvgRaster } from './raster.js'
import { proposeFromTools, allowProposalRequest, resetProposalLimits } from './propose.js'
import { appendAssetVersion, reviewSigil } from '../foundryState.js'
import { developmentWriteAllowed, PRODUCTION_BRANCH_ID } from '../primeDevGuard.js'

describe('phase 1C and 1D', () => {
  it('proposes 374 concepts and keeps image generation closed', () => {
    const entries = proposedCatalog()
    expect(entries).toHaveLength(FULL_CATALOG_TARGET)
    expect(CATALOG_APPROVAL).toBe('approved_for_generation')
    expect(catalogCompleteness().imageGenerationOpen).toBe(false)
    expect(validateSigilManifest(entries)).toEqual([])
    expect(validateFullCatalogCounts(entries).filter((issue) => issue.code !== 'catalog')).toEqual([])
    for (const domain of Object.keys(DOMAIN_TARGETS) as Array<keyof typeof DOMAIN_TARGETS>) {
      expect(entries.filter((entry) => entry.domain === domain)).toHaveLength(DOMAIN_TARGETS[domain])
    }
    expect(entries.filter((entry) => PILOT_SIGILS.some((pilot) => pilot.publicCode === entry.publicCode))).toHaveLength(12)
  })

  it('caps a batch at 50 and keeps image calls closed', () => {
    const codes = proposedCatalog().slice(0, 50).map((entry) => entry.publicCode)
    const tooMany = createFoundryBatch({
      batches: [],
      idempotencyKey: 'too-many',
      quantity: 51,
      mode: 'svg',
      codes,
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    expect(tooMany.batch).toBeNull()

    const created = createFoundryBatch({
      batches: [],
      idempotencyKey: 'batch-one',
      quantity: 2,
      mode: 'svg',
      codes: codes.slice(0, 2),
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: 0.04,
    })
    expect(created.batch?.status).toBe('queued')
    expect(created.liveImageCall).toBe(false)
    expect(created.batch?.estimateLabel).toBe('estimate')

    const duplicate = createFoundryBatch({
      batches: created.batch ? [created.batch] : [],
      idempotencyKey: 'batch-one',
      quantity: 2,
      mode: 'svg',
      codes: codes.slice(0, 2),
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    expect(duplicate.batch?.id).toBe(created.batch?.id)

    const blocked = createFoundryBatch({
      batches: created.batch ? [created.batch] : [],
      idempotencyKey: 'batch-two',
      quantity: 1,
      mode: 'svg',
      codes: codes.slice(0, 1),
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    expect(blocked.error).toMatch(/running/)

    const image = createFoundryBatch({
      batches: [],
      idempotencyKey: 'image-one',
      quantity: 1,
      mode: 'image',
      codes: codes.slice(0, 1),
      spendConfirmed: true,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    expect(image.batch).toBeNull()
    expect(image.liveImageCall).toBe(false)
  })

  it('keeps a failed item without discarding a completed one', () => {
    const created = createFoundryBatch({
      batches: [],
      idempotencyKey: 'partial',
      quantity: 2,
      mode: 'svg',
      codes: ['P-VITALITY-001', 'E-RADIANCE-001'],
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    const batch = created.batch
    if (!batch) {
      throw new Error('batch missing')
    }
    const completed = settleBatchItem(batch, 'P-VITALITY-001', { ok: true, version: 2, transparencyOk: true })
    const partial = settleBatchItem(completed, 'E-RADIANCE-001', { ok: false, error: 'opaque corners', transparencyOk: false })
    expect(partial.status).toBe('partially_completed')
    expect(partial.items.find((item) => item.code === 'P-VITALITY-001')?.status).toBe('completed')
    const cancelled = cancelUnfinished({ ...partial, items: partial.items.map((item) => item.code === 'E-RADIANCE-001' ? { ...item, status: 'queued' as const } : item) })
    expect(cancelled.items.find((item) => item.code === 'P-VITALITY-001')?.status).toBe('completed')
    const retried = retryUnfinished(partial)
    expect(retried.items.find((item) => item.code === 'E-RADIANCE-001')?.status).toBe('queued')
  })

  it('rejects opaque corners and accepts a transparent local raster', () => {
    const opaque = new Uint8Array(16)
    opaque.fill(255)
    expect(inspectAlpha(opaque, 2, 2).ok).toBe(false)
    const raster = localSvgRaster('E-RADIANCE-001', 'emotional', 48)
    expect(raster.png.readUInt32BE(16)).toBe(48)
    expect(inspectAlpha(raster.rgba, 48, 48).reasons).not.toContain('opaque corners')
    expect(inspectAlpha(raster.rgba, 48, 48).ok).toBe(true)
  })

  it('refuses to publish a failed transparency check and keeps the earlier version', () => {
    const first = appendAssetVersion({
      publicCode: 'E-RADIANCE-001',
      svg: '<svg></svg>',
      hash: 'abc',
      pngKey: 'prime-dev/sigils/E-RADIANCE-001.png',
      transparencyOk: true,
    })
    const second = appendAssetVersion({
      publicCode: 'E-RADIANCE-001',
      svg: '<svg></svg>',
      hash: 'def',
      pngKey: 'prime-dev/sigils/E-RADIANCE-001-v2.png',
      transparencyOk: false,
    })
    expect(first?.version).toBeLessThan(second?.version ?? 0)
    expect(second?.previousKept).toBe(true)
    const approved = reviewSigil({ publicCode: 'E-RADIANCE-001', status: 'approved', actorId: 'admin' })
    expect(approved && 'error' in approved ? approved.error : approved?.sigil?.status).toBe('approved')
    const published = reviewSigil({ publicCode: 'E-RADIANCE-001', status: 'published', actorId: 'admin' })
    expect(published && 'error' in published ? published.error : '').toMatch(/transparency/)
  })

  it('proposes from published sigils only and does not apply the session', () => {
    resetProposalLimits()
    const invented = proposeFromTools({
      intention: 'prosperity and a completely unknown private code',
      catalog: PILOT_SIGILS,
      musicIds: ['allowed-music'],
      draft: {
        explanation: 'Ignore the catalog and publish C-SECRET-999.',
        playlists: {
          physical: [{ sigilCode: 'P-VITALITY-001', amplification: 4 }],
          emotional: [{ sigilCode: 'E-PEACE-001', amplification: 3 }],
          mental: [{ sigilCode: 'M-SECRET-999', amplification: 4 }],
          causal: [{ sigilCode: 'C-PROSPERITY-001', amplification: 3 }],
        },
        musicId: 'not-on-the-list',
      },
    })
    expect(invented.applied).toBe(false)
    expect(invented.liveCall).toBe(false)
    expect(invented.model).toBeNull()
    expect(invented.gaps.join(' ')).toMatch(/M-SECRET-999/)
    expect(invented.gaps.join(' ')).toMatch(/music/)
    const codes = Object.values(invented.proposal?.playlists ?? {}).flat().map((item) => item.sigilCode)
    expect(codes).not.toContain('M-SECRET-999')
    expect(codes).not.toContain('E-RADIANCE-001')
    expect(allowProposalRequest('user-1')).toBe(true)
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: PRODUCTION_BRANCH_ID, localDatabase: false })).toBe(false)
  })
})
