import { artDirectionFor, buildSigilGenerationPrompt, type ArtDirectionSource, type SigilArtDirection } from './artDirection.js'

export const FOUNDRY_IMAGE_MODEL = 'gpt-image-2'
export const FOUNDRY_IMAGE_MODEL_NOTE =
  'GPT Image 2 (gpt-image-2) is the generation model. The request stays 1024×1024, quality low, and a transparent PNG.'
export const FOUNDRY_IMAGE_SIZE = '1024x1024'
export const FOUNDRY_IMAGE_QUALITIES = ['low', 'medium', 'high'] as const
export type FoundryImageQuality = (typeof FOUNDRY_IMAGE_QUALITIES)[number]
export const FOUNDRY_IMAGE_QUALITY: FoundryImageQuality = 'low'
export const FOUNDRY_IMAGE_FORMAT = 'png'
export const FOUNDRY_METADATA_MODEL = 'gpt-5-mini'

export const DEFAULT_STYLE_PROMPT =
  'Minimalist vector-like geometric assumption sigil. Simple recognizable composition, clean consistent strokes, balanced symmetry where the concept calls for it, high contrast, luminous edges, and transparent negative space. No letters, no solid background, no checkerboard, no rectangular plate, no photorealistic scene, and no ornament that disappears at a small size.'

export function imageQuality(value: string | undefined): FoundryImageQuality {
  return value === 'medium' || value === 'high' ? value : 'low'
}

export function imageGenerationRequest(prompt: string, quality: FoundryImageQuality = FOUNDRY_IMAGE_QUALITY) {
  return {
    model: FOUNDRY_IMAGE_MODEL,
    prompt,
    size: '1024x1024' as const,
    quality,
    background: 'transparent' as const,
    output_format: 'png' as const,
    n: 1,
  }
}

export function sigilImagePrompt(input: {
  style?: string
  name?: string
  domain?: string
  definition?: string
  visualBrief?: string
  styleNote?: string
  direction?: SigilArtDirection
  concept?: ArtDirectionSource
}) {
  const direction = input.direction ?? (input.concept ? artDirectionFor(input.concept) : null)
  if (direction) {
    const style = input.style?.trim()
    return buildSigilGenerationPrompt(direction, {
      administratorStyle: style && style !== DEFAULT_STYLE_PROMPT ? style : undefined,
      administratorNote: input.styleNote,
    })
  }
  return [
    input.style?.trim() || DEFAULT_STYLE_PROMPT,
    input.styleNote?.trim() ? `Administrator note: ${input.styleNote.trim()}` : '',
    `One distinct assumption sigil for ${input.name ?? 'sigil'}.`,
    `Domain: ${input.domain ?? 'mixed'}. ${input.definition ?? ''}`,
    input.visualBrief ? `Composition: ${input.visualBrief}` : '',
    'Center the symbol with transparent padding. Do not draw text or a backdrop.',
  ]
    .filter((part) => part.length > 0)
    .join(' ')
}

export function liveImageExecutionEnabled(envValue: string | undefined) {
  return envValue === 'true'
}

export function estimateBatchCost(quantity: number, unitUsd: number | null) {
  if (unitUsd === null || !Number.isFinite(unitUsd) || unitUsd <= 0) {
    return {
      label: 'unavailable' as const,
      totalUsd: null,
      note: 'No administrator unit-cost assumption is configured. This is not a provider invoice.',
    }
  }
  return {
    label: 'assumption' as const,
    totalUsd: Math.round(quantity * unitUsd * 100) / 100,
    note: 'Administrator-configured assumption. OpenAI has not reported this as the billed amount.',
  }
}

export interface ParsedSigilMetadata {
  description: string
  assumptionStatement: string
  primaryKeywords: string[]
  synonyms: string[]
}

export function parseSigilMetadata(content: string): ParsedSigilMetadata | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch {
    return null
  }
  if (!parsed || typeof parsed !== 'object') return null
  const record = parsed as Record<string, unknown>
  const description = typeof record.description === 'string' ? record.description.trim() : ''
  const assumptionStatement = typeof record.assumptionStatement === 'string' ? record.assumptionStatement.trim() : ''
  const words = (value: unknown) =>
    Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0).map((item) => item.trim()).slice(0, 8) : []
  if (description.length < 8 || assumptionStatement.length < 8) return null
  const primaryKeywords = words(record.primaryKeywords)
  if (primaryKeywords.length === 0) return null
  return { description: description.slice(0, 500), assumptionStatement: assumptionStatement.slice(0, 240), primaryKeywords, synonyms: words(record.synonyms) }
}
