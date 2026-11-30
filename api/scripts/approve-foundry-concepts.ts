import { proposedCatalog } from '../src/modules/prime/core/proposedCatalog.js'
import { markCatalogApprovedForGeneration } from '../src/modules/prime/foundryPersistence.js'
import { postgresClient } from '../src/db/client.js'

const entries = proposedCatalog().map((entry) => ({
  publicCode: entry.publicCode,
  name: entry.name,
  domain: entry.domain,
  category: entry.category,
  description: entry.description,
  assumptionStatement: entry.assumptionStatement,
  primaryKeywords: entry.primaryKeywords,
  synonyms: entry.synonyms,
}))

const result = await markCatalogApprovedForGeneration(entries)
console.log(JSON.stringify({ concepts: result.concepts, artworkRowsUnchanged: result.artworkRowsUnchanged, requested: entries.length }))
await postgresClient?.end()
