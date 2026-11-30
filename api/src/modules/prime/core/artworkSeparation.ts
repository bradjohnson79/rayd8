export type PrimeArtworkKind = 'rayd8-image-glyph' | 'assumption-sigil'

export const IMAGE_GLYPH_CATALOG = 'amrita-core'
export const IMAGE_GLYPH_VERSION = 'original'

const ASSUMPTION_CODE = /^[A-Z][A-Z0-9]*-[A-Z0-9]+-\d{3}$/

export type ArtworkCacheEntry = {
  kind: PrimeArtworkKind
  key: string
  assetId: string
}

const artworkCache = new Map<string, ArtworkCacheEntry>()

export function isAssumptionSigilCode(value: string) {
  return ASSUMPTION_CODE.test(value)
}

export function isImageGlyphAsset(value: string) {
  return value.endsWith('.png') && !value.includes('/') && !value.includes('\\') && !isAssumptionSigilCode(value)
}

export function imageGlyphCacheKey(assetId: string) {
  if (!isImageGlyphAsset(assetId)) {
    throw new Error('An assumption sigil cannot be stored as an image glyph.')
  }
  return `image-glyph:${assetId}:${IMAGE_GLYPH_VERSION}`
}

export function assumptionSigilCacheKey(code: string, publishedVersion: number, hash: string) {
  if (!isAssumptionSigilCode(code)) {
    throw new Error('An image glyph cannot be stored as an assumption sigil.')
  }
  return `assumption-sigil:${code}:${publishedVersion}:${hash}`
}

export function artworkHash(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(16)
}

export function rememberArtwork(entry: ArtworkCacheEntry) {
  const prefix = entry.kind === 'rayd8-image-glyph' ? 'image-glyph:' : 'assumption-sigil:'
  if (!entry.key.startsWith(prefix)) return
  artworkCache.set(entry.key, entry)
}

export function recallArtwork(kind: PrimeArtworkKind, key: string) {
  const entry = artworkCache.get(key)
  if (!entry || entry.kind !== kind || entry.key !== key) return null
  if (kind === 'rayd8-image-glyph' && !isImageGlyphAsset(entry.assetId)) return null
  if (kind === 'assumption-sigil' && !isAssumptionSigilCode(entry.assetId)) return null
  const prefix = kind === 'rayd8-image-glyph' ? 'image-glyph:' : 'assumption-sigil:'
  if (!key.startsWith(prefix)) return null
  return entry
}

export function dropCrossKindArtwork() {
  for (const [key, entry] of artworkCache) {
    const prefix = entry.kind === 'rayd8-image-glyph' ? 'image-glyph:' : 'assumption-sigil:'
    if (!key.startsWith(prefix) || entry.key !== key) artworkCache.delete(key)
  }
}

export function honeycombGlyphSources(files: readonly string[], glyphSet: string) {
  const filesOnly = files.filter(isImageGlyphAsset)
  const rejected = files.filter((file) => !isImageGlyphAsset(file) || isAssumptionSigilCode(file))
  return {
    kind: 'rayd8-image-glyph' as const,
    catalog: IMAGE_GLYPH_CATALOG,
    ignoredGlyphSet: glyphSet === IMAGE_GLYPH_CATALOG ? null : glyphSet,
    files: filesOnly,
    rejected,
    cacheKeys: filesOnly.map((file) => imageGlyphCacheKey(file)),
  }
}

export function missingImageGlyphs(catalog: readonly string[], present: ReadonlySet<string>) {
  return catalog.filter((file) => isImageGlyphAsset(file) && !present.has(file))
}

export function assumptionFrameRequest(code: string | null) {
  if (!code || !isAssumptionSigilCode(code)) {
    return { kind: 'assumption-sigil' as const, code: null as string | null, rejected: code }
  }
  return { kind: 'assumption-sigil' as const, code, rejected: null as string | null }
}

export function withAssumptionPlaylists<T extends { hexGrid: { glyphSet: string }; playlists: unknown }>(
  prescription: T,
  playlists: T['playlists'],
): T {
  return {
    ...prescription,
    playlists,
    hexGrid: { ...prescription.hexGrid, glyphSet: IMAGE_GLYPH_CATALOG },
  }
}
