import { PILOT_SIGILS, renderPilotSigil } from './core/catalog.js'
import { foundryJobKey } from './core/jobs.js'
import { hashEmbedding } from './core/retrieval.js'
import { designSpecFromCode } from './core/svg.js'

export const PRODUCTION_BRANCH_ID = 'br-dark-tooth-akeka7zu'

export function assertPrimeDevTarget(input: {
  nodeEnv: string | undefined
  primeEnabled: boolean
  targetName: string | undefined
  branchId: string | undefined
}) {
  if (input.nodeEnv === 'production') {
    throw new Error('Refusing Prime persistence while NODE_ENV is production.')
  }
  if (!input.primeEnabled) {
    throw new Error('Refusing Prime persistence while Prime is disabled.')
  }
  if (input.targetName !== 'prime-dev') {
    throw new Error('Refusing Prime persistence because the connected database is not prime-dev.')
  }
  if (!input.branchId || input.branchId === PRODUCTION_BRANCH_ID || !input.branchId.startsWith('br-')) {
    throw new Error('Refusing Prime persistence because the branch id is missing or is production.')
  }
}

export function pilotSeedRows() {
  return PILOT_SIGILS.map((sigil) => {
    const rendered = renderPilotSigil(sigil)
    return {
      publicCode: sigil.publicCode,
      name: sigil.name,
      domain: sigil.domain,
      category: sigil.category,
      description: sigil.description,
      assumptionStatement: sigil.assumptionStatement,
      primaryKeywords: sigil.primaryKeywords,
      secondaryKeywords: sigil.secondaryKeywords,
      semanticTags: sigil.semanticTags,
      synonyms: sigil.synonyms,
      relatedCodes: sigil.relatedCodes,
      designSpec: designSpecFromCode(sigil.publicCode, sigil.domain),
      status: sigil.status,
      publishedVersion: sigil.status === 'published' ? 1 : null,
      embedding: hashEmbedding(
        [sigil.name, sigil.description, ...sigil.primaryKeywords, ...sigil.synonyms].join(' '),
      ),
      svg: rendered.svg,
      svgHash: rendered.hash,
    }
  })
}

export function completedJobKey(code: string) {
  return foundryJobKey(code, 1, 'generate', 0)
}
