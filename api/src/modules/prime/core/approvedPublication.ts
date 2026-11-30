export const EXPECTED_DOMAIN_COUNTS = {
  physical: 100,
  emotional: 79,
  mental: 78,
  causal: 117,
} as const

export type AssumptionDomain = keyof typeof EXPECTED_DOMAIN_COUNTS

export interface StoredArtworkVersion {
  version: number
  hash: string
  codesApplied: boolean
}

export interface PublicationConcept {
  code: string
  name: string
  domain: AssumptionDomain
  publishedVersion: number | null
  versions: StoredArtworkVersion[]
}

export interface ApprovedArtwork {
  code: string
  hash: string
}

export interface PublicationAction {
  code: string
  name: string
  domain: AssumptionDomain
  action: 'reuse' | 'register'
  version: number
  hash: string
  previousPublishedVersion: number | null
  previousPublishedHash: string | null
  codesApplied: boolean
  preservedCodedVersions: number[]
  resetBecauseArtworkChanged: boolean
}

export function planApprovedPublication(concepts: PublicationConcept[], approved: ApprovedArtwork[]) {
  const problems: string[] = []
  const codes = concepts.map((concept) => concept.code)
  const duplicates = codes.filter((code, index) => codes.indexOf(code) !== index)
  if (duplicates.length > 0) problems.push(`Duplicate concept codes: ${[...new Set(duplicates)].join(', ')}`)
  if (concepts.length !== 374) problems.push(`Expected 374 concepts and found ${concepts.length}.`)
  for (const domain of Object.keys(EXPECTED_DOMAIN_COUNTS) as AssumptionDomain[]) {
    const count = concepts.filter((concept) => concept.domain === domain).length
    if (count !== EXPECTED_DOMAIN_COUNTS[domain]) {
      problems.push(`${domain} has ${count} concepts, expected ${EXPECTED_DOMAIN_COUNTS[domain]}.`)
    }
  }
  const approvedByCode = new Map<string, string>()
  for (const artwork of approved) {
    if (approvedByCode.has(artwork.code)) problems.push(`Duplicate approved artwork for ${artwork.code}.`)
    approvedByCode.set(artwork.code, artwork.hash)
  }
  const missing = concepts.filter((concept) => !approvedByCode.has(concept.code)).map((concept) => concept.code)
  const extra = [...approvedByCode.keys()].filter((code) => !concepts.some((concept) => concept.code === code))
  if (missing.length > 0) problems.push(`Missing approved artwork for ${missing.length} concepts.`)
  if (extra.length > 0) problems.push(`Approved artwork has ${extra.length} codes that are not canonical concepts.`)
  if (problems.length > 0) return { ok: false as const, problems, actions: [] as PublicationAction[] }

  const actions = concepts.map((concept) => {
    const hash = approvedByCode.get(concept.code) ?? ''
    const match = concept.versions.find((version) => version.hash === hash)
    const published = concept.versions.find((version) => version.version === concept.publishedVersion)
    const preservedCodedVersions = concept.versions.filter((version) => version.codesApplied).map((version) => version.version)
    const nextVersion = Math.max(0, ...concept.versions.map((version) => version.version)) + 1
    return {
      code: concept.code,
      name: concept.name,
      domain: concept.domain,
      action: match ? 'reuse' as const : 'register' as const,
      version: match?.version ?? nextVersion,
      hash,
      previousPublishedVersion: concept.publishedVersion,
      previousPublishedHash: published?.hash ?? null,
      codesApplied: match?.codesApplied === true,
      preservedCodedVersions,
      resetBecauseArtworkChanged: !match && preservedCodedVersions.length > 0,
    }
  })
  return { ok: true as const, problems: [], actions }
}

export function codingProgress(actions: Array<Pick<PublicationAction, 'domain' | 'codesApplied'>>) {
  const summarize = (rows: typeof actions) => {
    const applied = rows.filter((row) => row.codesApplied).length
    return {
      total: rows.length,
      applied,
      open: rows.length - applied,
      percent: rows.length === 0 ? 0 : Math.round((applied / rows.length) * 100),
    }
  }
  return {
    all: summarize(actions),
    physical: summarize(actions.filter((row) => row.domain === 'physical')),
    emotional: summarize(actions.filter((row) => row.domain === 'emotional')),
    mental: summarize(actions.filter((row) => row.domain === 'mental')),
    causal: summarize(actions.filter((row) => row.domain === 'causal')),
  }
}
