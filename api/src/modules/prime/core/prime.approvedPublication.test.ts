import { describe, expect, it } from 'vitest'
import { codingProgress, planApprovedPublication, type PublicationConcept } from './approvedPublication.js'
import { assumptionSigilCacheKey, artworkHash } from './artworkSeparation.js'

function concept(code: string, domain: PublicationConcept['domain'], versions: PublicationConcept['versions'] = []): PublicationConcept {
  return { code, name: code, domain, publishedVersion: versions[0]?.version ?? null, versions }
}

function collection(approvedHash = 'approved') {
  const domains = [
    ['physical', 100],
    ['emotional', 79],
    ['mental', 78],
    ['causal', 117],
  ] as const
  const concepts: PublicationConcept[] = []
  const approved: Array<{ code: string; hash: string }> = []
  for (const [domain, count] of domains) {
    const prefix = domain[0].toUpperCase()
    for (let index = 1; index <= count; index += 1) {
      const code = `${prefix}-SAMPLE-${String(index).padStart(3, '0')}`
      concepts.push(concept(code, domain, [{ version: 1, hash: 'legacy', codesApplied: code === 'E-SAMPLE-001' }]))
      approved.push({ code, hash: approvedHash })
    }
  }
  return { concepts, approved }
}

describe('approved assumption publication', () => {
  it('publishes one current artwork per concept and does not inherit old coding', () => {
    const { concepts, approved } = collection()
    const plan = planApprovedPublication(concepts, approved)
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.actions).toHaveLength(374)
    expect(new Set(plan.actions.map((action) => action.code)).size).toBe(374)
    expect(plan.actions.every((action) => action.action === 'register' && action.codesApplied === false)).toBe(true)
    expect(plan.actions.find((action) => action.code === 'E-SAMPLE-001')?.resetBecauseArtworkChanged).toBe(true)
    expect(plan.actions.find((action) => action.code === 'E-SAMPLE-001')?.preservedCodedVersions).toEqual([1])
    const progress = codingProgress(plan.actions)
    expect(progress.all).toEqual({ total: 374, applied: 0, open: 374, percent: 0 })
    expect(progress.physical.total).toBe(100)
    expect(progress.emotional.total).toBe(79)
    expect(progress.mental.total).toBe(78)
    expect(progress.causal.total).toBe(117)
  })

  it('keeps coding when the approved artwork is the same stored version', () => {
    const { concepts, approved } = collection('same')
    concepts[0] = concept(concepts[0].code, 'physical', [{ version: 2, hash: 'same', codesApplied: true }])
    approved[0] = { code: concepts[0].code, hash: 'same' }
    const plan = planApprovedPublication(concepts, approved)
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    const kept = plan.actions.find((action) => action.code === concepts[0].code)
    expect(kept).toMatchObject({ action: 'reuse', version: 2, codesApplied: true, resetBecauseArtworkChanged: false })
    expect(codingProgress(plan.actions).all.applied).toBe(1)
  })

  it('stops instead of publishing an incomplete collection', () => {
    const { concepts, approved } = collection()
    const plan = planApprovedPublication(concepts.slice(0, 373), approved.slice(0, 373))
    expect(plan.ok).toBe(false)
    expect(plan.actions).toHaveLength(0)
  })

  it('keeps assumption artwork cache identity separate from image glyphs', () => {
    const hash = artworkHash('<svg></svg>')
    expect(assumptionSigilCacheKey('P-VITALITY-001', 3, hash)).toBe(`assumption-sigil:P-VITALITY-001:3:${hash}`)
    expect(() => assumptionSigilCacheKey('HEART.png', 1, hash)).toThrow(/assumption sigil/)
  })
})
