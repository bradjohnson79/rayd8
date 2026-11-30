import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { IMAGE_GLYPH_CATALOG } from './artworkSeparation.js'
import { publishedPilotSigils } from './catalog.js'
import { glyphAssignment } from './glyphMotion.js'
import { IMAGE_GLYPH_INDEX, glyphShare, retrieveImageGlyphs, sessionGlyphCycle } from './imageGlyphIndex.js'
import { createDefaultPrescription } from './prescription.js'
import { proposeFromTools } from './propose.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'

const AMRITA = [...readFileSync(new URL('../../../../../web/src/features/prime/amritaGlyphs.ts', import.meta.url), 'utf8').matchAll(/"([^"]+\.png)"/g)].map((match) => match[1] ?? '')
const catalog = publishedPilotSigils()

function proposal(intention: string) {
  return proposeFromTools({ intention, catalog, musicIds: ['track-calm'] })
}

function ids(intention: string) {
  return proposal(intention).proposal?.hexGrid.glyphPool.map((pick) => pick.id) ?? []
}

describe('intention image glyph orchestration', () => {
  it('indexes only original image glyphs that exist', () => {
    expect(IMAGE_GLYPH_INDEX.map((glyph) => glyph.id).sort()).toEqual([...AMRITA].sort())
    expect(IMAGE_GLYPH_INDEX.every((glyph) => glyph.id.endsWith('.png'))).toBe(true)
  })

  it('keeps an eyes session on the eye glyph', () => {
    const eyes = retrieveImageGlyphs('I want a session focused exclusively on my eyes')
    expect(eyes.focus).toBe('specific')
    expect(eyes.pool.map((pick) => pick.id)).toEqual(['EYE.png'])
    const cycle = sessionGlyphCycle(AMRITA, eyes.pool, eyes.focus)
    expect(new Set(cycle)).toEqual(new Set(['EYE.png']))
    expect(glyphShare(cycle, 40).get('EYE.png')).toBe(40)
    const built = proposal('I want a session focused exclusively on my eyes')
    expect(built.proposal?.hexGrid.glyphSet).toBe(IMAGE_GLYPH_CATALOG)
    expect(ids('I want a session focused exclusively on my eyes')).toEqual(['EYE.png'])
  })

  it('keeps a heart session on the heart glyph and a published heart sigil', () => {
    const heart = proposal('I want a session focused exclusively on my heart')
    expect(heart.proposal?.hexGrid.glyphPool.map((pick) => pick.id)).toEqual(['HEART.png'])
    expect(heart.proposal?.playlists.physical.some((item) => item.sigilCode === 'P-HEART-001')).toBe(true)
    expect(heart.proposal?.playlists.physical.every((item) => item.sigilCode.startsWith('P-'))).toBe(true)
  })

  it('splits eyes and heart evenly, and gives heart the dominant share when it is primary', () => {
    const both = retrieveImageGlyphs('I want to focus on my eyes and heart')
    expect(both.focus).toBe('specific')
    expect(both.pool.map((pick) => pick.id).sort()).toEqual(['EYE.png', 'HEART.png'])
    expect(glyphAssignment(0, 2, 210)).toHaveLength(210)
    const equal = sessionGlyphCycle(AMRITA, both.pool, both.focus)
    const equalCounts = glyphShare(equal, 20)
    expect(equalCounts.get('EYE.png')).toBe(10)
    expect(equalCounts.get('HEART.png')).toBe(10)

    const primary = retrieveImageGlyphs('I want primarily heart imagery with secondary eye imagery')
    expect(primary.focus).toBe('balanced')
    expect(primary.pool.find((pick) => pick.id === 'HEART.png')?.role).toBe('primary')
    expect(primary.pool.find((pick) => pick.id === 'EYE.png')?.role).toBe('supporting')
    const weighted = sessionGlyphCycle(AMRITA, primary.pool, primary.focus)
    const counts = glyphShare(weighted, 50)
    expect(counts.get('HEART.png')).toBe(40)
    expect(counts.get('EYE.png')).toBe(10)
  })

  it('opens traditional wealth centers for financial abundance and leaves a body-only request alone', () => {
    const abundance = retrieveImageGlyphs('I want financial abundance')
    const ids = abundance.pool.map((pick) => pick.id)
    expect(abundance.focus).toBe('balanced')
    expect(abundance.traditionNote).toMatch(/Chinese medicine/)
    for (const id of ['MULADHARA.png', 'MANIPURA.png', 'DANTIENS.png', 'LIVER.png', 'SPLEEN.png', 'ADRENAL-KIDNEYS.png']) {
      expect(abundance.pool.find((pick) => pick.id === id)?.role).toBe('primary')
    }
    for (const id of ['STOMACH.png', 'PANCREAS.png', 'SWADISTHANA.png']) {
      expect(abundance.pool.find((pick) => pick.id === id)?.role).toBe('supporting')
    }
    expect(ids).not.toContain('EYE.png')
    expect(ids).not.toContain('HEART.png')
    expect(ids).not.toContain('SAHASRARA.png')
    expect(ids).not.toContain('BRAIN.png')
    const cycle = sessionGlyphCycle(AMRITA, abundance.pool, abundance.focus)
    expect(new Set(cycle).size).toBe(ids.length)
    expect(proposal('I want my circumstances to improve').proposal?.hexGrid.glyphPool.map((pick) => pick.id).sort()).toEqual([...ids].sort())
    expect(proposal('I want financial abundance').explanation).toMatch(/symbolic correspondences/)

    const eyes = retrieveImageGlyphs('I want a session focused exclusively on my eyes')
    expect(eyes.pool.map((pick) => pick.id)).toEqual(['EYE.png'])
    expect(eyes.traditionNote).toBeNull()

    const running = proposal('I want a general wellness session').proposal ?? createDefaultPrescription()
    const adjustment = interpretAdjustment('I want financial abundance.', running)
    expect(adjustment.patch.glyphPool).toEqual(abundance.pool)
    expect(adjustment.patch.glyphFocus).toBe('balanced')
  })

  it('opens the chakra column, spine, and brain for inner development', () => {
    const inner = retrieveImageGlyphs('I want inner development')
    const ids = inner.pool.map((pick) => pick.id)
    expect(inner.focus).toBe('balanced')
    expect(inner.traditionNote).toMatch(/chakra column/)
    for (const id of ['MULADHARA.png', 'SWADISTHANA.png', 'MANIPURA.png', 'ANAHATA.png', 'VISSHUDDHA.png', 'AJNA.png', 'SAHASRARA.png', 'SPINE.png', 'BRAIN.png', 'PINEAL GLAND.png']) {
      expect(inner.pool.find((pick) => pick.id === id)?.role).toBe('primary')
    }
    for (const id of ['NADIS.png', 'DANTIENS.png', '5 VAYU BODY.png', 'ACUPUNCTURE BODIES.png', 'AKASHIC BODY.png', 'ASTRAL BODY.png', 'MENTAL BODY.png']) {
      expect(inner.pool.find((pick) => pick.id === id)?.role).toBe('supporting')
    }
    expect(ids).not.toContain('EYE.png')
    expect(ids).not.toContain('LUNGS.png')
    expect(ids).not.toContain('LIVER.png')
    const cycle = sessionGlyphCycle(AMRITA, inner.pool, inner.focus)
    expect(new Set(cycle).size).toBe(ids.length)
    expect(proposal('I want spiritual development').explanation).toMatch(/symbolic correspondences/)
    expect(proposal('I want to meditate').proposal?.hexGrid.glyphPool.map((pick) => pick.id).sort()).toEqual([...ids].sort())

    const peace = retrieveImageGlyphs('I want inner peace and emotional harmony')
    expect(peace.traditionNote).toBeNull()
    expect(peace.pool.map((pick) => pick.id)).not.toContain('SAHASRARA.png')
  })

  it('uses energetic glyphs for inner peace and the full library for general wellness', () => {
    const peace = retrieveImageGlyphs('I want inner peace and emotional harmony')
    expect(peace.pool.map((pick) => pick.id)).toContain('EMOTIONAL BODY.png')
    expect(peace.pool.map((pick) => pick.id)).not.toContain('EYE.png')
    expect(peace.pool.map((pick) => pick.id)).not.toContain('LUNGS.png')
    const wellness = retrieveImageGlyphs('I want a general wellness session')
    expect(wellness.focus).toBe('general')
    expect(sessionGlyphCycle(AMRITA, wellness.pool, wellness.focus)).toHaveLength(AMRITA.length)
  })

  it('reshuffles inside the selected pool and does not invent a missing glyph', () => {
    const pool = retrieveImageGlyphs('I want a session focused exclusively on my eyes').pool
    const cycle = sessionGlyphCycle(AMRITA, pool, 'specific')
    const first = glyphAssignment(0, cycle.length, 12).map((index) => cycle[index])
    const next = glyphAssignment(1, cycle.length, 12).map((index) => cycle[index])
    expect(new Set(first)).toEqual(new Set(['EYE.png']))
    expect(new Set(next)).toEqual(new Set(['EYE.png']))
    const missing = retrieveImageGlyphs('I want a session focused exclusively on my teeth')
    expect(missing.pool).toEqual([])
    expect(missing.gaps.join(' ')).toMatch(/No original Image Glyph/)
    expect(sessionGlyphCycle(AMRITA, missing.pool, missing.focus)).toEqual([])
    expect(proposal('I want a session focused exclusively on my teeth').proposal?.hexGrid.glyphPool).toEqual([])
  })

  it('changes a running focus and can restore the previous pool without touching the clock fields', () => {
    const base = proposal('I want to focus on my eyes and heart').proposal ?? createDefaultPrescription()
    const started = base.durationMinutes
    const adjustment = interpretAdjustment('Add more heart-related imagery and reduce the eye focus.', base)
    const applied = validateLivePatch({ base, revision: 2, expectedRevision: 2, patch: adjustment.patch, catalog })
    expect(applied.ok).toBe(true)
    if (!applied.ok) return
    expect(applied.next.hexGrid.glyphPool.find((pick) => pick.id === 'HEART.png')?.role).toBe('primary')
    expect(applied.next.hexGrid.glyphPool.find((pick) => pick.id === 'EYE.png')?.role).toBe('supporting')
    expect(applied.next.durationMinutes).toBe(started)
    expect(applied.next.rotationSeconds).toBe(base.rotationSeconds)
    expect(applied.next.playlists.physical.some((item) => item.sigilCode === 'P-HEART-001')).toBe(true)
    const undone = base.hexGrid.glyphPool.map((pick) => pick.id).sort()
    expect(undone).toEqual(['EYE.png', 'HEART.png'])
  })
})
