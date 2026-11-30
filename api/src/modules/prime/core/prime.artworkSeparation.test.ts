import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const AMRITA_GLYPH_FILES = [...readFileSync(new URL('../../../../../web/src/features/prime/amritaGlyphs.ts', import.meta.url), 'utf8').matchAll(/"([^"]+\.png)"/g)].map((match) => match[1] ?? '')
import { elapsedMs } from './clock.js'
import { FIBONACCI_CYCLE_SECONDS, FIBONACCI_FORWARD, FIBONACCI_REVERSE, fibonacciSchedule } from './fibonacci.js'
import { glyphAssignment, glyphReshuffle } from './glyphMotion.js'
import { createDefaultPrescription } from './prescription.js'
import { proposeFromTools } from './propose.js'
import { randomPrescription } from './sessionCompose.js'
import { publishedPilotSigils } from './catalog.js'
import {
  assumptionFrameRequest,
  assumptionSigilCacheKey,
  dropCrossKindArtwork,
  honeycombGlyphSources,
  imageGlyphCacheKey,
  IMAGE_GLYPH_CATALOG,
  missingImageGlyphs,
  recallArtwork,
  rememberArtwork,
  withAssumptionPlaylists,
} from './artworkSeparation.js'

describe('image glyphs stay separate from assumption sigils', () => {
  it('resolves the honeycomb from the original image glyph catalog', () => {
    const present = new Set(readdirSync(new URL('../../../../../web/public/amrita_app/glyphs/', import.meta.url)).filter((name) => name.endsWith('.png')))
    const sources = honeycombGlyphSources(AMRITA_GLYPH_FILES, IMAGE_GLYPH_CATALOG)
    expect(sources.kind).toBe('rayd8-image-glyph')
    expect(sources.catalog).toBe('amrita-core')
    expect(sources.files).toEqual([...AMRITA_GLYPH_FILES])
    expect(sources.files.every((file) => present.has(file))).toBe(true)
    expect(missingImageGlyphs(AMRITA_GLYPH_FILES, present)).toEqual([])
    expect(sources.cacheKeys[0]).toBe('image-glyph:5 VAYU BODY.png:original')
  })

  it('resolves assumption frames from canonical sigil codes only', () => {
    const request = assumptionFrameRequest('M-CLARITY-001')
    expect(request).toEqual({ kind: 'assumption-sigil', code: 'M-CLARITY-001', rejected: null })
    expect(assumptionSigilCacheKey('M-CLARITY-001', 3, 'abc')).toBe('assumption-sigil:M-CLARITY-001:3:abc')
  })

  it('refuses assumption sigil identifiers in honeycomb cells', () => {
    const sources = honeycombGlyphSources(['HEART.png', 'P-VITALITY-001', 'E-PEACE-001.svg'], 'P-VITALITY-001')
    expect(sources.files).toEqual(['HEART.png'])
    expect(sources.rejected).toEqual(['P-VITALITY-001', 'E-PEACE-001.svg'])
    expect(sources.ignoredGlyphSet).toBe('P-VITALITY-001')
    expect(() => imageGlyphCacheKey('P-VITALITY-001')).toThrow(/assumption sigil/)
  })

  it('refuses image glyph identifiers in assumption frames', () => {
    expect(assumptionFrameRequest('HEART.png')).toEqual({ kind: 'assumption-sigil', code: null, rejected: 'HEART.png' })
    expect(() => assumptionSigilCacheKey('HEART.png', 1, 'abc')).toThrow(/image glyph/)
  })

  it('keeps artwork caches from colliding across namespaces', () => {
    rememberArtwork({ kind: 'rayd8-image-glyph', key: imageGlyphCacheKey('HEART.png'), assetId: 'HEART.png' })
    rememberArtwork({ kind: 'assumption-sigil', key: assumptionSigilCacheKey('P-HEART-001', 2, 'ff'), assetId: 'P-HEART-001' })
    rememberArtwork({ kind: 'assumption-sigil', key: 'image-glyph:HEART.png:original', assetId: 'P-HEART-001' })
    expect(recallArtwork('assumption-sigil', imageGlyphCacheKey('HEART.png'))).toBeNull()
    expect(recallArtwork('rayd8-image-glyph', assumptionSigilCacheKey('P-HEART-001', 2, 'ff'))).toBeNull()
    expect(recallArtwork('rayd8-image-glyph', imageGlyphCacheKey('HEART.png'))?.assetId).toBe('HEART.png')
    dropCrossKindArtwork()
    expect(recallArtwork('rayd8-image-glyph', imageGlyphCacheKey('HEART.png'))?.assetId).toBe('HEART.png')
  })

  it('does not change honeycomb artwork when an assumption sigil version changes', () => {
    const before = honeycombGlyphSources(AMRITA_GLYPH_FILES, IMAGE_GLYPH_CATALOG).cacheKeys
    const first = assumptionSigilCacheKey('E-PEACE-001', 1, 'aaa')
    const next = assumptionSigilCacheKey('E-PEACE-001', 2, 'bbb')
    const after = honeycombGlyphSources(AMRITA_GLYPH_FILES, IMAGE_GLYPH_CATALOG).cacheKeys
    expect(first).not.toBe(next)
    expect(after).toEqual(before)
  })

  it('keeps a new session and changed assumption selections on the image glyph catalog', () => {
    const surprise = randomPrescription('separation-seed', publishedPilotSigils())
    expect(surprise.prescription.hexGrid.glyphSet).toBe(IMAGE_GLYPH_CATALOG)
    expect(surprise.prescription.playlists.mental[0]?.sigilCode).toMatch(/^[A-Z]/)
    const manual = withAssumptionPlaylists(createDefaultPrescription(), {
      ...createDefaultPrescription().playlists,
      mental: [{ sigilCode: 'M-MASTERY-001', amplification: 4 }],
    })
    expect(manual.hexGrid.glyphSet).toBe(IMAGE_GLYPH_CATALOG)
    expect(manual.playlists.mental[0]?.sigilCode).toBe('M-MASTERY-001')
    expect(honeycombGlyphSources(AMRITA_GLYPH_FILES, manual.hexGrid.glyphSet).files).toEqual([...AMRITA_GLYPH_FILES])
  })

  it('reshuffles indexes into the image glyph library and does not borrow assumption codes', () => {
    const library = honeycombGlyphSources(AMRITA_GLYPH_FILES, IMAGE_GLYPH_CATALOG).files
    const first = glyphAssignment(glyphReshuffle(0, 15000).step, library.length, 12)
    const next = glyphAssignment(glyphReshuffle(15000, 15000).step, library.length, 12)
    expect(first.every((index) => library[index]?.endsWith('.png'))).toBe(true)
    expect(next.every((index) => library[index]?.endsWith('.png'))).toBe(true)
    expect(next.join()).not.toBe(first.join())
  })

  it('does not fall back across catalogs when artwork is missing', () => {
    const sources = honeycombGlyphSources(AMRITA_GLYPH_FILES, IMAGE_GLYPH_CATALOG)
    expect(missingImageGlyphs(sources.files, new Set(['HEART.png']))).not.toContain('P-HEART-001')
    expect(assumptionFrameRequest(null).code).toBeNull()
    expect(sources.files.some((file) => file.includes('P-'))).toBe(false)
  })

  it('keeps guide, surprise, and manual selections from replacing image glyphs', () => {
    const guided = proposeFromTools({
      intention: 'I want a calming, peaceful session',
      catalog: publishedPilotSigils(),
      musicIds: ['track-calm'],
    })
    expect(guided.proposal?.hexGrid.glyphSet).toBe(IMAGE_GLYPH_CATALOG)
    expect(guided.proposal?.playlists.emotional.every((item) => item.sigilCode.startsWith('E-'))).toBe(true)
    const files = honeycombGlyphSources(AMRITA_GLYPH_FILES, guided.proposal?.hexGrid.glyphSet ?? '').files
    expect(files.some((file) => guided.proposal?.playlists.emotional.some((item) => item.sigilCode === file))).toBe(false)
  })

  it('leaves the Fibonacci schedule and session clock unchanged', () => {
    expect(FIBONACCI_FORWARD).toEqual([1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144])
    expect(FIBONACCI_REVERSE).toEqual([89, 55, 34, 21, 13, 8, 5, 3, 2, 1, 1])
    expect(FIBONACCI_CYCLE_SECONDS).toBe(1216)
    expect(fibonacciSchedule()).toHaveLength(46)
    expect(elapsedMs(10_000, 1_000, 500)).toBe(8500)
  })

  it('does not let the honeycomb renderer request assumption sigils', () => {
    const source = readFileSync(new URL('../../../../../web/src/features/prime/layers/HexGlyphCanvas.tsx', import.meta.url), 'utf8')
    expect(source).not.toContain('candidate-sigils')
    expect(source).toContain('honeycombGlyphSources')
    expect(source).toContain('amritaGlyphUrl')
  })
})
