import { isImageGlyphAsset } from './artworkSeparation.js'
import { tokenize } from './retrieval.js'
import { traditionCentersFor } from './traditionCenters.js'

export const GLYPH_FOCI = ['specific', 'balanced', 'general'] as const
export type GlyphFocus = (typeof GLYPH_FOCI)[number]
export type GlyphRole = 'primary' | 'supporting'

export type GlyphPick = {
  id: string
  role: GlyphRole
}

export type ImageGlyphRecord = {
  id: string
  name: string
  description: string
  category: 'anatomical' | 'system' | 'molecular' | 'energetic'
  system: string
  structures: string[]
  keywords: string[]
  synonyms: string[]
  supports: string[]
}

const GENERIC = new Set(['body', 'system', 'gland', 'cell', 'level', 'field'])

const FILES = [
  '5 VAYU BODY.png',
  'ACUPUNCTURE BODIES.png',
  'ADRENAL-KIDNEYS.png',
  'ADRENALINE.png',
  'AJNA.png',
  'AKASHIC BODY.png',
  'ANAHATA.png',
  'ASTRAL BODY.png',
  'BALANCED BRAIN HEMISPHERES.png',
  'BLADDER.png',
  'BLOOD CELLS.png',
  'BLOOD VESSELS.png',
  'BONE MARROW.png',
  'BRAIN NEURONS.png',
  'BRAIN.png',
  'CARTILAGE.png',
  'CIRCULATORY SYSTEM.png',
  'DANTIENS.png',
  'DMT.png',
  'DNA LEVEL REFINEMENT.png',
  'DNA.png',
  'EAR.png',
  'ELBOW.png',
  'EMOTIONAL BODY.png',
  'ESTROGEN.png',
  'EYE.png',
  'FEMALE REPRODUCTIVE.png',
  'FOOT.png',
  'FULL FEMALE BODY.png',
  'FULL MALE BODY.png',
  'HAIR.png',
  'HAND.png',
  'HEART.png',
  'HYDROGEN.png',
  'HYPOTHALAMUS-AMYGDALA-PITUITARY.png',
  'IMMUNE CELLS.png',
  'KNEE.png',
  'LARGE-SMALL INTESTINES.png',
  'LIVER.png',
  'LUNGS.png',
  'LYMPHATIC SYSTEM.png',
  'MALE REPRODUCTIVE.png',
  'MAMMARY GLAND-BREAST.png',
  'MANIPURA.png',
  'MELATONIN.png',
  'MENTAL BODY.png',
  'MOUTH.png',
  'MULADHARA.png',
  'MUSCULAR SYSTEM.png',
  'NADIS.png',
  'NEGATIVE ION.png',
  'NERVOUS SYSTEM.png',
  'NOSE.png',
  'OVARY.png',
  'OXYGEN.png',
  'PANCREAS.png',
  'PINEAL GLAND.png',
  'PROGESTERONE.png',
  'SAHASRARA.png',
  'SEROTONIN.png',
  'SINUS GLANDS.png',
  'SKELETAL BODY.png',
  'SKIN.png',
  'SPINE.png',
  'SPLEEN.png',
  'STOMACH.png',
  'SWADISTHANA.png',
  'TELOMERES.png',
  'TENDONS.png',
  'TESTE.png',
  'TESTOSTERONE.png',
  'THYMUS.png',
  'THYROID.png',
  'TORUS FIELD for EMF.png',
  'VISSHUDDHA.png',
] as const

const CATEGORY: Record<string, ImageGlyphRecord['category']> = {
  'ADRENALINE.png': 'molecular',
  'DMT.png': 'molecular',
  'DNA LEVEL REFINEMENT.png': 'molecular',
  'DNA.png': 'molecular',
  'ESTROGEN.png': 'molecular',
  'HYDROGEN.png': 'molecular',
  'MELATONIN.png': 'molecular',
  'NEGATIVE ION.png': 'molecular',
  'OXYGEN.png': 'molecular',
  'PROGESTERONE.png': 'molecular',
  'SEROTONIN.png': 'molecular',
  'TELOMERES.png': 'molecular',
  'TESTOSTERONE.png': 'molecular',
  '5 VAYU BODY.png': 'energetic',
  'ACUPUNCTURE BODIES.png': 'energetic',
  'AJNA.png': 'energetic',
  'AKASHIC BODY.png': 'energetic',
  'ANAHATA.png': 'energetic',
  'ASTRAL BODY.png': 'energetic',
  'DANTIENS.png': 'energetic',
  'EMOTIONAL BODY.png': 'energetic',
  'MANIPURA.png': 'energetic',
  'MENTAL BODY.png': 'energetic',
  'MULADHARA.png': 'energetic',
  'NADIS.png': 'energetic',
  'SAHASRARA.png': 'energetic',
  'SWADISTHANA.png': 'energetic',
  'TORUS FIELD for EMF.png': 'energetic',
  'VISSHUDDHA.png': 'energetic',
  'CIRCULATORY SYSTEM.png': 'system',
  'IMMUNE CELLS.png': 'system',
  'LYMPHATIC SYSTEM.png': 'system',
  'MUSCULAR SYSTEM.png': 'system',
  'NERVOUS SYSTEM.png': 'system',
  'SKELETAL BODY.png': 'system',
  'FEMALE REPRODUCTIVE.png': 'system',
  'MALE REPRODUCTIVE.png': 'system',
  'FULL FEMALE BODY.png': 'system',
  'FULL MALE BODY.png': 'system',
}

const EXTRA: Record<string, Partial<Pick<ImageGlyphRecord, 'keywords' | 'synonyms' | 'system' | 'structures' | 'supports'>>> = {
  'EYE.png': { keywords: ['vision', 'sight', 'ocular', 'eyesight'], system: 'vision', structures: ['eye'], supports: ['BRAIN.png', 'NERVOUS SYSTEM.png'] },
  'HEART.png': { keywords: ['cardiac'], system: 'circulation', structures: ['heart'], supports: ['CIRCULATORY SYSTEM.png', 'BLOOD VESSELS.png', 'BLOOD CELLS.png'] },
  'EAR.png': { keywords: ['hearing'], system: 'hearing', structures: ['ear'], supports: ['NERVOUS SYSTEM.png'] },
  'LUNGS.png': { keywords: ['lung', 'breath', 'respiratory'], system: 'respiration', structures: ['lung'], supports: ['OXYGEN.png'] },
  'BRAIN.png': { keywords: ['mind'], system: 'nervous', structures: ['brain'], supports: ['BRAIN NEURONS.png', 'BALANCED BRAIN HEMISPHERES.png', 'NERVOUS SYSTEM.png'] },
  'EMOTIONAL BODY.png': { keywords: ['emotion', 'peace', 'peaceful', 'calm', 'calming', 'harmony', 'feeling'], system: 'emotion', supports: ['ANAHATA.png', 'SEROTONIN.png'] },
  'ANAHATA.png': { keywords: ['chakra', 'compassion', 'harmony'], system: 'emotion' },
  'MENTAL BODY.png': { keywords: ['mind', 'awareness', 'thought', 'clarity'], system: 'mind', supports: ['BRAIN.png'] },
  'ASTRAL BODY.png': { keywords: ['energy', 'energetic'], system: 'energy' },
  'SEROTONIN.png': { keywords: ['mood'], system: 'emotion' },
  'CIRCULATORY SYSTEM.png': { keywords: ['circulation', 'cardiac'], system: 'circulation', supports: ['HEART.png', 'BLOOD VESSELS.png'] },
  'ADRENAL-KIDNEYS.png': { keywords: ['kidney', 'adrenal'], system: 'urinary', structures: ['kidney', 'adrenal'] },
  'LARGE-SMALL INTESTINES.png': { keywords: ['intestine', 'gut', 'bowel'], system: 'digestion' },
  'HYPOTHALAMUS-AMYGDALA-PITUITARY.png': { keywords: ['hypothalamus', 'amygdala', 'pituitary'], system: 'endocrine' },
  'PINEAL GLAND.png': { keywords: ['pineal'], system: 'endocrine', supports: ['MELATONIN.png'] },
  'MAMMARY GLAND-BREAST.png': { keywords: ['breast', 'mammary'], system: 'reproduction' },
  'TORUS FIELD for EMF.png': { keywords: ['torus', 'emf', 'electromagnetic'], system: 'energy' },
  'DNA LEVEL REFINEMENT.png': { keywords: ['dna', 'genetic'], system: 'cellular' },
  'BALANCED BRAIN HEMISPHERES.png': { keywords: ['hemisphere', 'brain'], system: 'nervous' },
}

function fold(token: string) {
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`
  if (token.endsWith('s') && !token.endsWith('ss') && token.length > 3) return token.slice(0, -1)
  return token
}

function titleName(file: string) {
  return file
    .replace(/\.png$/i, '')
    .replace(/-/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replace(/\bDna\b/g, 'DNA')
    .replace(/\bDmt\b/g, 'DMT')
    .replace(/\bEmf\b/g, 'EMF')
}

function keywordsFor(_file: string, name: string, extra: string[] = []) {
  const fromName = tokenize(name).map(fold).filter((token) => token.length > 2 && !GENERIC.has(token))
  return [...new Set([...fromName, ...extra.map(fold)])]
}

export const IMAGE_GLYPH_INDEX: ImageGlyphRecord[] = FILES.map((file) => {
  const extra = EXTRA[file] ?? {}
  const name = titleName(file)
  const category = CATEGORY[file] ?? 'anatomical'
  return {
    id: file,
    name,
    description: `Original RAYD8 image glyph, ${name}.`,
    category,
    system: extra.system ?? category,
    structures: extra.structures ?? keywordsFor(file, name).slice(0, 3),
    keywords: keywordsFor(file, name, extra.keywords),
    synonyms: extra.synonyms ?? [],
    supports: (extra.supports ?? []).filter((id) => (FILES as readonly string[]).includes(id)),
  }
})

const BY_ID = new Map(IMAGE_GLYPH_INDEX.map((glyph) => [glyph.id, glyph]))

export function imageGlyphRecord(id: string) {
  return BY_ID.get(id) ?? null
}

export function imageGlyphName(id: string) {
  return BY_ID.get(id)?.name ?? id.replace(/\.png$/i, '')
}

const STOP = new Set([
  'the', 'and', 'for', 'with', 'want', 'focus', 'focused', 'session', 'imagery', 'image', 'images',
  'glyph', 'glyphs', 'related', 'more', 'reduce', 'only', 'just', 'please', 'prime', 'honeycomb',
  'original', 'exclusively', 'primarily', 'primary', 'secondary', 'general', 'wellness', 'area',
  'areas', 'some', 'both', 'throughout', 'visual', 'visually',
])

function queryTokens(text: string) {
  return [...new Set(tokenize(text).map(fold).filter((token) => token.length > 2 && !STOP.has(token)))]
}

function tokenHit(queryToken: string, keyword: string) {
  if (queryToken === keyword) return true
  if (queryToken.length < 5 || keyword.length < 4) return false
  return queryToken.startsWith(keyword) || keyword.startsWith(queryToken)
}

function scoreGlyph(glyph: ImageGlyphRecord, tokens: string[]) {
  const words = [...glyph.keywords, ...tokenize(glyph.name).map(fold), ...glyph.synonyms.flatMap((synonym) => tokenize(synonym).map(fold))]
  return tokens.filter((token) => words.some((word) => tokenHit(token, word))).length
}

function glyphsForTokens(tokens: string[]) {
  return IMAGE_GLYPH_INDEX.filter((glyph) => scoreGlyph(glyph, tokens) > 0).map((glyph) => glyph.id)
}

function phraseTokens(phrase: string) {
  return queryTokens(phrase)
}

export type GlyphRetrieval = {
  focus: GlyphFocus
  pool: GlyphPick[]
  addressed: boolean
  gaps: string[]
  areas: string[]
  traditionNote: string | null
}

function uniquePicks(ids: string[], role: GlyphRole): GlyphPick[] {
  const seen = new Set<string>()
  const picks: GlyphPick[] = []
  for (const id of ids) {
    if (!BY_ID.has(id) || seen.has(id) || !isImageGlyphAsset(id)) continue
    seen.add(id)
    picks.push({ id, role })
  }
  return picks
}

export function retrieveImageGlyphs(intention: string): GlyphRetrieval {
  const text = intention.toLowerCase()
  const general = /general wellness|overall wellness|whole body|broad selection|entire library|general session/.test(text)
  const exclusive = /exclusively|nothing but|specific focus|only my|only the|just my|just the/.test(text)
  const prioritized = /primarily|secondary|balanced focus|supporting glyph|more [a-z0-9 -]+imagery|reduce (?:the )?[a-z0-9 -]+focus/.test(text)
  const asked = /focus on|concentrate on|imagery|image glyph/.test(text)
  const primaryPhrase = text.match(/primarily ([a-z0-9 -]+?)(?: imagery| glyphs| focus| with| and|,|$)/)?.[1] ?? text.match(/more ([a-z0-9 -]+?)(?:-related)? imagery/)?.[1] ?? ''
  const secondaryPhrase = text.match(/secondary ([a-z0-9 -]+?)(?: imagery| glyphs| focus| with| and|,|$)/)?.[1] ?? text.match(/reduce (?:the )?([a-z0-9 -]+?) focus/)?.[1] ?? ''

  if (general && !primaryPhrase && !exclusive) {
    return { focus: 'general', pool: [], addressed: true, gaps: [], areas: ['general wellness'], traditionNote: null }
  }

  const namedSecondary = phraseTokens(secondaryPhrase)
  const namedPrimary = phraseTokens(primaryPhrase)
  let primaryIds = namedPrimary.length > 0 ? glyphsForTokens(namedPrimary) : glyphsForTokens(queryTokens(intention))
  let secondaryIds = namedSecondary.length > 0 ? glyphsForTokens(namedSecondary).filter((id) => !primaryIds.includes(id)) : []
  const tradition = traditionCentersFor(intention)
  const exclusiveBody = exclusive && primaryIds.length > 0
  if (tradition && !exclusiveBody) {
    const traditionPrimary = tradition.picks.filter((pick) => pick.role === 'primary').map((pick) => pick.id)
    const traditionSupporting = tradition.picks.filter((pick) => pick.role === 'supporting').map((pick) => pick.id)
    primaryIds = [...new Set([...primaryIds, ...traditionPrimary])]
    secondaryIds = [...new Set([...secondaryIds, ...traditionSupporting])].filter((id) => !primaryIds.includes(id))
  }
  const traditionNote = tradition && !exclusiveBody ? tradition.note : null
  const focus: GlyphFocus = exclusive ? 'specific' : prioritized || secondaryIds.length > 0 ? 'balanced' : primaryIds.length > 0 ? 'specific' : 'general'
  const gaps: string[] = []
  if ((exclusive || asked || namedPrimary.length > 0) && primaryIds.length === 0 && secondaryIds.length === 0) {
    gaps.push('No original Image Glyph matches this focus. Unrelated artwork was not added.')
    return { focus: 'specific', pool: [], addressed: true, gaps, areas: queryTokens(intention), traditionNote: null }
  }
  if (primaryIds.length === 0 && secondaryIds.length === 0) {
    return { focus: 'general', pool: [], addressed: general, gaps: [], areas: [], traditionNote: null }
  }

  const supporting = focus === 'balanced'
    ? secondaryIds.length > 0
      ? secondaryIds
      : primaryIds.flatMap((id) => BY_ID.get(id)?.supports ?? []).filter((id) => !primaryIds.includes(id))
    : []
  const pool = [...uniquePicks(primaryIds, 'primary'), ...uniquePicks(supporting, 'supporting')]
  const areas = [...new Set(pool.map((pick) => imageGlyphName(pick.id)))]
  return { focus, pool, addressed: true, gaps, areas, traditionNote }
}

export function sessionGlyphCycle(catalog: readonly string[], pool: readonly GlyphPick[], focus: GlyphFocus) {
  const allowed = new Set(catalog.filter((file) => isImageGlyphAsset(file)))
  const known = pool.filter((pick) => allowed.has(pick.id) && isImageGlyphAsset(pick.id))
  if (focus === 'general' && known.length === 0) return catalog.filter((file) => allowed.has(file))
  const primary = [...new Set(known.filter((pick) => pick.role === 'primary').map((pick) => pick.id))]
  const supporting = [...new Set(known.filter((pick) => pick.role === 'supporting').map((pick) => pick.id))].filter((id) => !primary.includes(id))
  const direct = primary.length > 0 ? primary : supporting
  if (focus !== 'balanced' || supporting.length === 0 || primary.length === 0) return direct
  const rounds = Math.max(primary.length, supporting.length)
  const cycle: string[] = []
  for (let round = 0; round < rounds; round += 1) {
    for (let slot = 0; slot < 4; slot += 1) cycle.push(primary[(round * 4 + slot) % primary.length]!)
    cycle.push(supporting[round % supporting.length]!)
  }
  return cycle
}

export function glyphShare(cycle: readonly string[], cellCount: number) {
  const counts = new Map<string, number>()
  if (cycle.length === 0 || cellCount <= 0) return counts
  const batches = Math.ceil(cellCount / cycle.length)
  for (let batch = 0; batch < batches; batch += 1) {
    for (const id of cycle) {
      if ([...counts.values()].reduce((sum, value) => sum + value, 0) >= cellCount) return counts
      counts.set(id, (counts.get(id) ?? 0) + 1)
    }
  }
  return counts
}
