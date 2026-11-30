import { describe, expect, it } from 'vitest'
import { alphaContour, rasterStrokeReview } from './alphaContour.js'
import { catalogEligibility, createFoundryBatch, planGenerateAll, reservedConceptCodes, selectFoundryCodes, selectRemainingConcepts, selectTestConcepts } from './batches.js'
import { CANCEL_TEST_CONCEPTS, CERTIFICATION_CONCEPTS, namedConceptCodes, paidGenerateAllBlocker } from '../foundryDurable.js'
import { estimateBatchCost, imageGenerationRequest, imageQuality, liveImageExecutionEnabled, parseSigilMetadata } from './imagePlan.js'
import { CATALOG_APPROVAL, proposedCatalog } from './proposedCatalog.js'
import { clearSolidBackground, decodePng, encodePng, processImageMaster } from './raster.js'
import { appendAssetVersion, approveCatalogConcepts, ensureDraftFromCatalog, foundryProgress, listCatalog, reviewSigil } from '../foundryState.js'
import { developmentWriteAllowed, PRIME_DEV_BRANCH_ID, PRODUCTION_BRANCH_ID } from '../primeDevGuard.js'

describe('sigil foundry completion', () => {
  it('approves every concept for generation without approving artwork', () => {
    expect(proposedCatalog()).toHaveLength(374)
    expect(CATALOG_APPROVAL).toBe('approved_for_generation')
    const rows = listCatalog()
    expect(rows.every((entry) => entry.conceptStatus === 'approved_concept')).toBe(true)
    const accepted = approveCatalogConcepts(['P-BREATH-001'], 'admin')
    expect(accepted.catalogApproval).toBe('approved_for_generation')
    expect(listCatalog().find((entry) => entry.publicCode === 'P-BREATH-001')?.artworkStatus).not.toBe('published')
    expect(rows.filter((entry) => entry.artworkComplete).length).toBeLessThan(374)
    const certification = namedConceptCodes(CERTIFICATION_CONCEPTS)
    const cancelTest = namedConceptCodes(CANCEL_TEST_CONCEPTS)
    expect(certification.error).toBeNull()
    expect(certification.concepts).toHaveLength(12)
    expect(new Set(certification.concepts.map((entry) => entry.primaryFamily)).size).toBeGreaterThan(3)
    expect(new Set(certification.concepts.map((entry) => entry.domain)).size).toBeGreaterThan(1)
    expect(cancelTest.concepts).toHaveLength(4)
    expect(cancelTest.concepts.some((entry) => certification.concepts.some((sample) => sample.publicCode === entry.publicCode))).toBe(false)
  })

  it('queues missing and warned artwork and keeps satisfactory pending work', () => {
    const report = catalogEligibility({
      catalog: ['none', 'clear', 'warned', 'failed', 'approved', 'published', 'held'],
      reserved: ['held'],
      sigils: [
        { publicCode: 'clear', status: 'pending_review', versions: [{ transparencyOk: true, reviewStatus: 'pending', design: { similarityWarnings: [] } }] },
        { publicCode: 'warned', status: 'pending_review', versions: [{ transparencyOk: true, reviewStatus: 'pending', design: { similarityWarnings: [{ code: 'clear' }] } }] },
        { publicCode: 'failed', status: 'generation_failed', versions: [{ transparencyOk: false, reviewStatus: 'failed', design: null }] },
        { publicCode: 'approved', status: 'approved', versions: [{ transparencyOk: true, reviewStatus: 'approved', design: null }] },
        { publicCode: 'published', status: 'published', versions: [{ transparencyOk: true, reviewStatus: 'approved', design: null }] },
        { publicCode: 'held', status: 'draft', versions: [] },
      ],
    })
    expect(report.counts).toEqual({ none: 1, pendingClear: 1, pendingWarning: 1, failed: 1, approved: 1, published: 1, reserved: 1 })
    expect(report.queue).toEqual(['none', 'warned', 'failed'])
    const publishedWithoutArtwork = catalogEligibility({
      catalog: ['P-BREATH-001'],
      reserved: [],
      sigils: [{ publicCode: 'P-BREATH-001', status: 'published', versions: [] }],
    })
    expect(publishedWithoutArtwork.counts.published).toBe(1)
    expect(publishedWithoutArtwork.queue).toEqual([])
  })

  it('stops a batch above 50 and previews only the requested concepts', () => {
    const catalog = proposedCatalog().map((entry) => ({ publicCode: entry.publicCode, domain: entry.domain, category: entry.category }))
    expect(selectFoundryCodes({ catalog, generated: [], quantity: 51, source: 'uncreated' }).error).toMatch(/1 to 50/)
    const selected = selectFoundryCodes({
      catalog,
      generated: [],
      quantity: 2,
      domain: 'physical',
      source: 'selected',
      codes: ['P-BREATH-001', 'P-BREATH-002', 'E-PEACE-001'],
    })
    expect(selected.codes).toEqual(['P-BREATH-001', 'P-BREATH-002'])
  })

  it('clears a solid plate and refuses to treat that as publishable before cleanup', () => {
    const rgba = new Uint8Array(16 * 16 * 4)
    for (let index = 0; index < rgba.length; index += 4) {
      rgba[index] = 240
      rgba[index + 1] = 240
      rgba[index + 2] = 240
      rgba[index + 3] = 255
    }
    for (let y = 6; y < 10; y += 1) {
      for (let x = 6; x < 10; x += 1) {
        const offset = (y * 16 + x) * 4
        rgba[offset] = 20
        rgba[offset + 1] = 40
        rgba[offset + 2] = 180
        rgba[offset + 3] = 255
      }
    }
    const processed = processImageMaster(rgba, 16, 16)
    expect(processed.report.reasons).not.toContain('opaque corners')
    expect(processed.report.ok).toBe(true)
    expect(clearSolidBackground(rgba, 16, 16)[3]).toBe(0)
  })

  it('draws a white contour without replacing the original pixel', () => {
    const rgba = new Uint8Array(5 * 5 * 4)
    const center = (2 * 5 + 2) * 4
    rgba[center] = 10
    rgba[center + 1] = 20
    rgba[center + 2] = 30
    rgba[center + 3] = 255
    const next = alphaContour(rgba, 5, 5, 1)
    const neighbor = (2 * 5 + 1) * 4
    expect(next[center]).toBe(10)
    expect(next[center + 3]).toBe(255)
    expect(next[neighbor]).toBe(255)
    expect(next[neighbor + 3]).toBe(255)
  })

  it('flags a raster stroke that cannot match the universal width', () => {
    const size = 64
    const rgba = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y += 1) {
      for (let x = 10; x < 18; x += 1) {
        rgba[(y * size + x) * 4 + 3] = 255
      }
    }
    const review = rasterStrokeReview(rgba, size, 9.43)
    expect(review.reliable).toBe(true)
    expect(review.review).toBe(true)
    expect(rasterStrokeReview(new Uint8Array(size * size * 4), size, 9.43).reliable).toBe(false)
  })

  it('plans gpt-image-2 transparency without enabling a live call', () => {
    const request = imageGenerationRequest('a geometric sigil')
    expect(request).toMatchObject({ model: 'gpt-image-2', size: '1024x1024', background: 'transparent', output_format: 'png', quality: 'low' })
    expect(imageGenerationRequest('a geometric sigil', imageQuality('high')).quality).toBe('high')
    expect(imageQuality('medium')).toBe('medium')
    expect(imageQuality(undefined)).toBe('low')
    expect(liveImageExecutionEnabled(undefined)).toBe(false)
    expect(liveImageExecutionEnabled('true')).toBe(true)
    expect(estimateBatchCost(2, null).label).toBe('unavailable')
    expect(estimateBatchCost(3, 1.25).totalUsd).toBe(3.75)
    expect(parseSigilMetadata(JSON.stringify({
      description: 'A symbolic assumption of steady vitality.',
      assumptionStatement: 'I am established in vitality.',
      primaryKeywords: ['vitality', 'energy'],
      synonyms: ['life force'],
    }))?.primaryKeywords).toEqual(['vitality', 'energy'])
  })

  it('gives every draft concept a distinct brief and keeps approved pilot text', () => {
    const entries = proposedCatalog()
    const drafts = entries.filter((entry) => entry.conceptStatus === 'draft')
    expect(drafts.every((entry) => !entry.definition.toLowerCase().includes('not an approved image'))).toBe(true)
    expect(new Set(drafts.map((entry) => entry.description)).size).toBe(drafts.length)
    expect(new Set(drafts.map((entry) => entry.visualBrief)).size).toBe(drafts.length)
    expect(entries.find((entry) => entry.publicCode === 'P-BREATH-001')?.description).toMatch(/diaphragm/i)
    expect(entries.find((entry) => entry.publicCode === 'P-CIRCULATION-001')?.description).toMatch(/warmth/i)
    const radiance = entries.find((entry) => entry.publicCode === 'E-RADIANCE-001')
    expect(radiance?.description).toBe('A symbolic assumption of warm emotional radiance.')
    expect(radiance?.stagedDescription).toMatch(/radiance/i)
    expect(radiance?.conceptStatus).toBe('approved_concept')
    expect(entries.filter((entry) => entry.overlapNote).length).toBeGreaterThan(10)
  })

  it('selects exactly three distinct test concepts and rejects a duplicate', () => {
    const codes = proposedCatalog().map((entry) => entry.publicCode)
    expect(selectTestConcepts(codes, ['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001']).error).toBeNull()
    expect(selectTestConcepts(codes, ['P-BREATH-001', 'P-BREATH-001', 'C-HARMONY-001']).error).toMatch(/different/)
    expect(selectTestConcepts(codes, ['P-BREATH-001']).error).toMatch(/exactly 3/)
    const one = selectFoundryCodes({ catalog: proposedCatalog(), generated: [], quantity: 1, source: 'selected', codes: ['P-BREATH-002'] })
    expect(one.codes).toEqual(['P-BREATH-002'])
  })

  it('requires artwork approval before publication and does not require a separate concept approval', () => {
    ensureDraftFromCatalog('P-SKIN-001')
    appendAssetVersion({
      publicCode: 'P-SKIN-001',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"></svg>',
      hash: 'skin-local',
      pngKey: 'memory/skin.png',
      transparencyOk: true,
    })
    expect(reviewSigil({ publicCode: 'P-SKIN-001', status: 'published', actorId: 'admin' })).toEqual({
      error: 'Approve this artwork version before publishing.',
    })
    expect(reviewSigil({ publicCode: 'P-SKIN-001', status: 'approved', actorId: 'admin' })?.sigil?.status).toBe('approved')
  })

  it('counts approved artwork once and leaves pending review incomplete', () => {
    const before = foundryProgress()
    expect(before.total).toBe(374)
    expect(before.remaining).toBe(before.total - before.completed)
    expect(listCatalog().find((entry) => entry.publicCode === 'E-RADIANCE-001')?.artworkComplete).toBe(false)
    const target = 'P-SKIN-004'
    expect(listCatalog().find((entry) => entry.publicCode === target)?.artworkComplete).toBe(false)
    ensureDraftFromCatalog(target)
    appendAssetVersion({
      publicCode: target,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"></svg>',
      hash: 'skin-pending',
      pngKey: 'memory/skin-pending.png',
      transparencyOk: true,
    })
    expect(foundryProgress().completed).toBe(before.completed)
    reviewSigil({ publicCode: target, status: 'approved', actorId: 'admin' })
    expect(foundryProgress().completed).toBe(before.completed + 1)
    appendAssetVersion({
      publicCode: target,
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"></svg>',
      hash: 'skin-again',
      pngKey: 'memory/skin-again.png',
      transparencyOk: true,
    })
    expect(foundryProgress().completed).toBe(before.completed + 1)
    expect(listCatalog().filter((entry) => entry.publicCode === target && entry.artworkComplete)).toHaveLength(1)
  })

  it('selects remaining concepts and releases failed reservations', () => {
    const catalog = ['A', 'B', 'C', 'D']
    const open = selectRemainingConcepts({ catalog, completed: ['A'], reserved: ['B'], quantity: 2 })
    expect(open.codes).toEqual(['C', 'D'])
    expect(selectRemainingConcepts({ catalog, completed: ['A'], reserved: [], quantity: 2 }).codes).toEqual(['B', 'C'])
    const retry = selectRemainingConcepts({ catalog, completed: [], reserved: [], quantity: 1, includeCompleted: false })
    expect(retry.codes).toEqual(['A'])
    const held = createFoundryBatch({
      batches: [],
      idempotencyKey: 'reserve-open',
      quantity: 1,
      mode: 'svg',
      codes: ['B'],
      spendConfirmed: false,
      liveImageAuthorized: false,
      estimatedUnitUsd: null,
    })
    expect(reservedConceptCodes(held.batch ? [held.batch] : [])).toEqual(['B'])
    const failed = held.batch
      ? { ...held.batch, status: 'failed' as const, items: held.batch.items.map((item) => ({ ...item, status: 'failed' as const })) }
      : null
    expect(reservedConceptCodes(failed ? [failed] : [])).toEqual([])
    expect(selectRemainingConcepts({ catalog, completed: ['A'], reserved: ['A', 'B', 'C', 'D'], quantity: 1 }).error).toMatch(/still need artwork/)
  })

  it('does not publish a failed transparency result', () => {
    appendAssetVersion({
      publicCode: 'P-VITALITY-001',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"></svg>',
      hash: 'failed-plate',
      pngKey: 'memory/failed.png',
      transparencyOk: false,
    })
    const blocked = reviewSigil({ publicCode: 'P-VITALITY-001', status: 'published', actorId: 'admin' })
    expect(blocked).toEqual({ error: 'A failed transparency check cannot be published.' })
  })

  it('reads a transparent PNG back into the same pixels', () => {
    const rgba = new Uint8Array(4 * 4 * 4)
    rgba[3] = 255
    rgba[7] = 128
    const decoded = decodePng(encodePng(rgba, 4, 4))
    expect(decoded?.width).toBe(4)
    expect(decoded?.height).toBe(4)
    expect(Array.from(decoded?.rgba ?? [])).toEqual(Array.from(rgba))
  })

  it('authorizes only the confirmed three-sigil low test', () => {
    const codes = proposedCatalog().slice(0, 10).map((entry) => entry.publicCode)
    const bulk = createFoundryBatch({
      batches: [],
      idempotencyKey: 'bulk-image-stays-closed',
      quantity: 10,
      mode: 'image',
      codes,
      spendConfirmed: true,
      liveImageAuthorized: true,
      estimatedUnitUsd: null,
      purpose: 'bulk',
      quality: 'low',
    })
    expect(bulk.batch).toBeNull()
    expect(bulk.liveImageCall).toBe(false)
    const opened = createFoundryBatch({
      batches: [],
      idempotencyKey: 'three-image-open',
      quantity: 3,
      mode: 'image',
      codes: ['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001'],
      spendConfirmed: true,
      liveImageAuthorized: true,
      estimatedUnitUsd: null,
      purpose: 'test',
      quality: 'low',
    })
    expect(opened.error).toBeNull()
    expect(opened.batch?.imageAuthorized).toBe(true)
    expect(opened.liveImageCall).toBe(false)
  })

  it('plans generate-all without a second run for completed or reserved concepts', () => {
    const plan = planGenerateAll({
      catalog: ['A', 'B', 'C'],
      completed: ['A'],
      reserved: ['B'],
    })
    expect(plan.toGenerate).toBe(1)
    expect(plan.codes).toEqual(['C'])
    expect(plan.batches).toBe(1)
    expect(paidGenerateAllBlocker()).toMatch(/not authorized/)
  })

  it('refuses a production branch write when the target is not prime-dev', () => {
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: PRODUCTION_BRANCH_ID, localDatabase: false })).toBe(false)
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: null, localDatabase: false })).toBe(false)
    expect(developmentWriteAllowed({ nodeEnv: 'development', branchId: PRIME_DEV_BRANCH_ID, localDatabase: false })).toBe(true)
  })
})
