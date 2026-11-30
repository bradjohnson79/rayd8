import type { GlyphPick, GlyphRole } from './imageGlyphIndex.js'

export type TraditionCenter = {
  id: string
  role: GlyphRole
  tradition: string
  center: string
}

const WEALTH_CENTERS: TraditionCenter[] = [
  { id: 'MULADHARA.png', role: 'primary', tradition: 'yoga', center: 'root center, the material foundation' },
  { id: 'MANIPURA.png', role: 'primary', tradition: 'yoga', center: 'navel center, personal power' },
  { id: 'DANTIENS.png', role: 'primary', tradition: 'Taoist practice', center: 'lower elixir field, the body\'s storehouse' },
  { id: 'LIVER.png', role: 'primary', tradition: 'Chinese medicine', center: 'liver, the wood organ of growth' },
  { id: 'SPLEEN.png', role: 'primary', tradition: 'Chinese medicine', center: 'spleen, the earth organ that holds nourishment' },
  { id: 'ADRENAL-KIDNEYS.png', role: 'primary', tradition: 'Chinese medicine', center: 'kidneys, the stored reserve' },
  { id: 'STOMACH.png', role: 'supporting', tradition: 'Chinese medicine', center: 'stomach, which receives nourishment' },
  { id: 'PANCREAS.png', role: 'supporting', tradition: 'Chinese medicine', center: 'pancreas, paired with the spleen\'s transforming work' },
  { id: 'SWADISTHANA.png', role: 'supporting', tradition: 'yoga', center: 'sacral center, the flow of resources' },
]

const SPIRITUAL_CENTERS: TraditionCenter[] = [
  { id: 'MULADHARA.png', role: 'primary', tradition: 'yoga', center: 'root center' },
  { id: 'SWADISTHANA.png', role: 'primary', tradition: 'yoga', center: 'sacral center' },
  { id: 'MANIPURA.png', role: 'primary', tradition: 'yoga', center: 'navel center' },
  { id: 'ANAHATA.png', role: 'primary', tradition: 'yoga', center: 'heart center' },
  { id: 'VISSHUDDHA.png', role: 'primary', tradition: 'yoga', center: 'throat center' },
  { id: 'AJNA.png', role: 'primary', tradition: 'yoga', center: 'brow center' },
  { id: 'SAHASRARA.png', role: 'primary', tradition: 'yoga', center: 'crown center' },
  { id: 'SPINE.png', role: 'primary', tradition: 'yoga', center: 'spinal axis' },
  { id: 'BRAIN.png', role: 'primary', tradition: 'contemplative anatomy', center: 'brain' },
  { id: 'PINEAL GLAND.png', role: 'primary', tradition: 'esoteric anatomy', center: 'pineal gland, inner sight' },
  { id: 'NADIS.png', role: 'supporting', tradition: 'yoga', center: 'energy channels' },
  { id: 'DANTIENS.png', role: 'supporting', tradition: 'Taoist practice', center: 'elixir fields' },
  { id: '5 VAYU BODY.png', role: 'supporting', tradition: 'yoga', center: 'five prana currents' },
  { id: 'ACUPUNCTURE BODIES.png', role: 'supporting', tradition: 'Chinese medicine', center: 'meridian body' },
  { id: 'AKASHIC BODY.png', role: 'supporting', tradition: 'subtle body', center: 'akashic body' },
  { id: 'ASTRAL BODY.png', role: 'supporting', tradition: 'subtle body', center: 'astral body' },
  { id: 'MENTAL BODY.png', role: 'supporting', tradition: 'subtle body', center: 'mental body' },
  { id: 'HYPOTHALAMUS-AMYGDALA-PITUITARY.png', role: 'supporting', tradition: 'esoteric anatomy', center: 'pituitary, paired with the brow center' },
  { id: 'BALANCED BRAIN HEMISPHERES.png', role: 'supporting', tradition: 'contemplative anatomy', center: 'balanced brain' },
]

const CIRCUMSTANCE = /\b(financial abundance|abundance|wealth|wealthy|prosperity|prosperous|money|finances|financial|income|riches|fortune|circumstances|material security|worldly success)\b|\b(improve my (life|situation|circumstances)|better circumstances|circumstances to improve)\b/i

const SPIRITUAL = /\b(spiritual|spirituality|spiritually|enlightenment|awakening|kundalini|chakra|chakras|meditation|meditate|consciousness|higher self|subtle body|inner development|inner work|inner path|inner journey|inner life|self-realization|self realization|contemplation|third eye|sushumna|prana)\b/i

export const WEALTH_TRADITION_NOTE = 'For material circumstances, the honeycomb uses traditional centers rather than the whole library: the yogic root and navel, the Taoist lower elixir field, and the Chinese medicine liver, spleen, and kidney reserve. Stomach, pancreas, and the sacral center support them. These are symbolic correspondences.'

export const SPIRITUAL_TRADITION_NOTE = 'For inner development, the honeycomb uses the chakra column, the spine, the brain, and the pineal gland. Nadis, elixir fields, the prana body, and the acupuncture body support them. These are symbolic correspondences.'

const COMBINED_TRADITION_NOTE = 'The honeycomb uses both sets of traditional centers: material circumstances, and the chakra column with the spine and brain. These are symbolic correspondences.'

function picksFrom(centers: TraditionCenter[]): GlyphPick[] {
  return centers.map((center) => ({ id: center.id, role: center.role }))
}

function mergePicks(groups: GlyphPick[][]) {
  const role = new Map<string, GlyphRole>()
  for (const picks of groups) {
    for (const pick of picks) {
      if (role.get(pick.id) !== 'primary') role.set(pick.id, pick.role)
    }
  }
  return [...role.entries()].map(([id, pickRole]) => ({ id, role: pickRole }))
}

export function traditionCentersFor(intention: string): { picks: GlyphPick[]; note: string } | null {
  const material = CIRCUMSTANCE.test(intention)
  const spiritual = SPIRITUAL.test(intention)
  if (!material && !spiritual) return null
  if (material && spiritual) {
    return { picks: mergePicks([picksFrom(WEALTH_CENTERS), picksFrom(SPIRITUAL_CENTERS)]), note: COMBINED_TRADITION_NOTE }
  }
  if (spiritual) return { picks: picksFrom(SPIRITUAL_CENTERS), note: SPIRITUAL_TRADITION_NOTE }
  return { picks: picksFrom(WEALTH_CENTERS), note: WEALTH_TRADITION_NOTE }
}
