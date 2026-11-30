import { describe, expect, it } from 'vitest'
import { artDirectionFor, buildSigilGenerationPrompt, promptIsConceptSpecific, SHARED_SIGIL_STYLE, TEST_SIGIL_CODES } from './artDirection.js'
import { PILOT_SIGILS, publishedPilotSigils, renderPilotSigil } from './catalog.js'
import { designPlanFor, GEOMETRY_FAMILIES, legacyDuplicatePlan, planBatchDesigns, renderFamilySvg, similaritySignals, sixSigilDiversityProof, silhouetteSimilarity, tooSimilar } from './geometryFamilies.js'
import { classifyImageError } from '../foundryImage.js'
import { sigilImagePrompt } from './imagePlan.js'
import { proposedCatalog } from './proposedCatalog.js'
import { evaluateArtworkGeometry, localFamilyRaster } from './raster.js'
import { selectRemainingConcepts } from './batches.js'
import { appendAssetVersion, listFoundrySigils } from '../foundryState.js'

describe('sigil art direction', () => {
  const catalog = proposedCatalog()
  const directions = catalog.map((entry) => artDirectionFor(entry))

  it('gives every concept its own metaphor and keeps the published pilot text', () => {
    expect(directions).toHaveLength(374)
    expect(directions.every((entry) => entry.visualMetaphor.length > 20)).toBe(true)
    expect(directions.every((entry) => entry.primaryMotif.length > 3 && entry.secondaryGeometry.length > 3)).toBe(true)
    expect(new Set(directions.map((entry) => entry.visualMetaphor)).size).toBe(374)
    expect(new Set(directions.map((entry) => `${entry.primaryMotif}::${entry.visualMetaphor}`)).size).toBe(374)
    expect(directions.some((entry) => /^concentric rings/i.test(entry.primaryMotif))).toBe(false)
    const radiance = PILOT_SIGILS.find((entry) => entry.publicCode === 'E-RADIANCE-001')
    expect(radiance?.description).toBe('A symbolic assumption of warm emotional radiance.')
    expect(radiance?.status).toBe('pending_review')
    expect(publishedPilotSigils().every((entry) => entry.status === 'published')).toBe(true)
    expect(catalog.every((entry) => entry.conceptStatus === 'approved_concept')).toBe(true)
  })

  it('builds different prompts for the three test sigils from one shared style', () => {
    const prompts = TEST_SIGIL_CODES.map((code) => {
      const concept = catalog.find((entry) => entry.publicCode === code)
      if (!concept) throw new Error(code)
      const direction = artDirectionFor(concept)
      const prompt = sigilImagePrompt({ concept })
      return { direction, prompt }
    })
    expect(prompts.map((entry) => entry.direction.primaryFamily)).toEqual(['waveform', 'radial', 'interlocking'])
    expect(prompts.map((entry) => entry.direction.primaryMotif)).toEqual([
      'expanding arc and flowing curves',
      'expanding rays and luminous arcs',
      'woven interconnected pathways',
    ])
    expect(new Set(prompts.map((entry) => entry.prompt)).size).toBe(3)
    for (const entry of prompts) {
      expect(promptIsConceptSpecific(entry.prompt, entry.direction)).toBe(true)
      expect(entry.prompt.startsWith(`Concept: ${entry.direction.name}.`)).toBe(true)
      expect(entry.prompt).toContain(SHARED_SIGIL_STYLE)
      expect(entry.prompt).not.toBe(SHARED_SIGIL_STYLE)
      expect(entry.prompt).toContain('1024 by 1024 PNG')
      expect(entry.prompt).not.toContain('Additional administrator style')
    }
    const custom = buildSigilGenerationPrompt(prompts[0]!.direction, { administratorStyle: 'Prefer wider margins.' })
    expect(custom).toContain('Additional administrator style: Prefer wider margins.')
    expect(custom).toContain('expanding arc and flowing curves')
    expect(custom).toContain('Primary geometric family: waveform')
  })

  it('separates close concepts by geometry rather than ring count', () => {
    const byName = new Map(directions.map((entry) => [entry.name, entry.primaryMotif]))
    expect(byName.get('Warm Hands')).not.toBe(byName.get('Warm Feet'))
    expect(byName.get('Steady Pulse')).not.toBe(byName.get('Pulse Calm'))
    expect(byName.get('Physical Vitality')).not.toBe(byName.get('Energy Balance'))
    expect(byName.get('Inner Happiness')).not.toBe(byName.get('Emotional Radiance'))
    expect(byName.get('Mental Confidence')).not.toBe(byName.get('Self-Mastery'))
    expect(byName.get('Prosperity')).not.toBe(byName.get('Financial Stability'))
    const prosperity = directions.find((entry) => entry.name === 'Prosperity')
    expect(prosperity?.avoid.join(' ')).toMatch(/currency symbols/)
    expect(prosperity?.visualMetaphor.toLowerCase()).not.toMatch(/dollar|coin/)
    const rest = directions.find((entry) => entry.name === 'Deep Rest')
    expect(rest?.primaryMotif).toBe('descending quiet arcs')
    expect(rest?.priorVisualBrief?.toLowerCase()).toContain('concentric')
  })

  it('checks transparency and placement without scoring uniqueness', () => {
    const rgba = new Uint8Array(32 * 32 * 4)
    for (let y = 12; y < 20; y += 1) {
      for (let x = 12; x < 20; x += 1) {
        const offset = (y * 32 + x) * 4
        rgba[offset] = 250
        rgba[offset + 1] = 250
        rgba[offset + 2] = 250
        rgba[offset + 3] = 255
      }
    }
    const report = evaluateArtworkGeometry(rgba, 32, 32)
    expect(report.transparencyOk).toBe(true)
    expect(report.centered).toBe(true)
    expect(report.clipped).toBe(false)
    expect(report.uniquenessScore).toBeNull()
    expect(report.administratorOnly).toContain('visual distinctiveness')
    rgba[3] = 255
    const clipped = evaluateArtworkGeometry(rgba, 32, 32)
    expect(clipped.clipped).toBe(true)
  })

  it('keeps a published version when a new artwork version is added', () => {
    const before = listFoundrySigils().find((entry) => entry.publicCode === 'P-HEART-001')
    expect(before?.status).toBe('published')
    expect(before?.publishedVersion).toBe(1)
    appendAssetVersion({
      publicCode: 'P-HEART-001',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"></svg>',
      hash: 'heart-new-version',
      pngKey: 'memory/heart-new.png',
      transparencyOk: true,
    })
    const after = listFoundrySigils().find((entry) => entry.publicCode === 'P-HEART-001')
    expect(after?.status).toBe('published')
    expect(after?.publishedVersion).toBe(1)
    expect(after?.versionCount).toBe((before?.versionCount ?? 1) + 1)
  })

  it('builds three different families and leaves the published template unchanged', () => {
    const concepts = TEST_SIGIL_CODES.map((code) => {
      const concept = catalog.find((entry) => entry.publicCode === code)
      if (!concept) throw new Error(code)
      return concept
    })
    const planned = planBatchDesigns(concepts)
    expect(planned.flags).toEqual([])
    expect(new Set(planned.plans.map((plan) => plan.primaryFamily)).size).toBe(3)
    const svgs = planned.plans.map((plan) => renderFamilySvg(plan))
    expect(new Set(svgs).size).toBe(3)
    for (const svg of svgs) {
      expect(svg).not.toMatch(/<circle\b/)
      expect(svg).toContain('<path ')
    }
    const published = renderPilotSigil(PILOT_SIGILS[0]!)
    expect(published.svg).toMatch(/<circle\b/)
    for (let index = 0; index < planned.plans.length; index += 1) {
      for (const other of planned.plans.slice(index + 1)) {
        expect(silhouetteSimilarity(planned.plans[index]!, other)).toBeLessThan(0.45)
      }
      const raster = localFamilyRaster(planned.plans[index]!, 128)
      const report = evaluateArtworkGeometry(raster.rgba, 128, 128)
      expect(report.transparencyOk).toBe(true)
      expect(report.clipped).toBe(false)
    }
    const plannedCatalog = catalog.map((entry) => designPlanFor(entry))
    const families = new Set(plannedCatalog.map((plan) => plan.primaryFamily))
    const supporting = new Set(plannedCatalog.map((plan) => plan.secondaryFamily))
    expect(families.size).toBeGreaterThanOrEqual(16)
    expect(GEOMETRY_FAMILIES.every((family) => families.has(family) || supporting.has(family))).toBe(true)
    const proof = sixSigilDiversityProof(catalog)
    expect(proof.ok).toBe(true)
    if (proof.ok) expect(new Set(proof.families).size).toBe(6)
  })

  it('separates the repaired pairs and warns on the old duplicate constructions', () => {
    const byName = (name: string) => {
      const concept = catalog.find((entry) => entry.name === name)
      if (!concept) throw new Error(name)
      return designPlanFor(concept)
    }
    const rib = byName('Rib Expansion')
    const airway = byName('Airway Openness')
    const limb = byName('Limb Warmth')
    const flow = byName('Peripheral Flow')
    expect(tooSimilar(rib, airway)).toBe(false)
    expect(tooSimilar(limb, flow)).toBe(false)
    expect(rib.primaryFamily).not.toBe(airway.primaryFamily)
    expect(limb.subtype).toBe('enveloping')
    expect(flow.subtype).toBe('pathway-network')
    expect(similaritySignals(legacyDuplicatePlan('waves', 'a'), legacyDuplicatePlan('waves', 'b')).length).toBeGreaterThanOrEqual(2)
    expect(similaritySignals(legacyDuplicatePlan('fan', 'c'), legacyDuplicatePlan('fan', 'd')).length).toBeGreaterThanOrEqual(2)
    for (const plan of [rib, airway, limb, flow]) {
      const svg = renderFamilySvg(plan)
      expect(svg).not.toMatch(/<circle\b|<rect\b|<text\b/)
      expect(svg).toMatch(/stroke-width="(?:36|22|14)"/)
      expect(svg).toContain('stroke-width="36"')
    }
    const proof = [byName('Prime Heart'), byName('Emotional Radiance'), byName('Emotional Peace'), byName('Mental Clarity'), byName('Prosperity'), byName('Life Harmony')]
    for (let index = 0; index < proof.length; index += 1) {
      for (const other of proof.slice(index + 1)) expect(tooSimilar(proof[index]!, other)).toBe(false)
    }
  })

  it('plans the catalog without exact duplicates or an unbounded retry', () => {
    const planned = planBatchDesigns(catalog)
    const hashes = planned.plans.map((plan) => renderFamilySvg(plan))
    expect(new Set(hashes).size).toBe(hashes.length)
    expect(planned.plans.every((plan) => plan.subtype.length > 0)).toBe(true)
    const counts = new Map<string, number>()
    for (const plan of planned.plans) counts.set(plan.primaryFamily, (counts.get(plan.primaryFamily) ?? 0) + 1)
    expect(Math.max(...counts.values())).toBeLessThanOrEqual(36)
    expect(planned.flags.every((flag) => flag.signals.length >= 2)).toBe(true)
  }, 20000)

  it('separates an authentication failure from a model or parameter refusal', () => {
    expect(classifyImageError({ name: 'Error', message: '401 Incorrect API key provided: sk-secret', status: 401 })).toBe('OpenAI rejected the API key. No image was created.')
    expect(classifyImageError({ name: 'Error', message: 'The project does not have access to gpt-image-2', status: 403 })).toMatch(/refused this model/)
    expect(classifyImageError({ name: 'Error', message: 'Invalid parameter: background', status: 400 })).toMatch(/rejected an image parameter/)
    expect(classifyImageError({ name: 'Error', message: 'Incorrect API key sk-livekeyvalue' })).not.toMatch(/sk-/)
  })

  it('still skips completed concepts in a bulk selection', () => {
    const selected = selectRemainingConcepts({
      catalog: ['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001', 'P-SKIN-001'],
      completed: ['E-RADIANCE-001'],
      reserved: ['C-HARMONY-001'],
      quantity: 2,
    })
    expect(selected.codes).toEqual(['P-BREATH-001', 'P-SKIN-001'])
  })
})
