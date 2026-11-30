import { sql } from 'drizzle-orm'
import { db, postgresClient } from '../src/db/client.js'
import { connectedBranchId } from '../src/db/devWriteGuard.js'
import { env } from '../src/env.js'
import { primeDevWriteAllowed } from '../src/modules/prime/primeDevGuard.js'

const branchId = await connectedBranchId()
if (!primeDevWriteAllowed({ nodeEnv: env.NODE_ENV, primeEnabled: env.PRIME_ENABLED === 'true', branchId })) {
  throw new Error('Refusing to read Foundry counts because the database is not the Prime development branch.')
}
if (!db) throw new Error('Database is not connected.')
const result = await db.execute(sql`
  SELECT status, concept_status, count(*)::int AS n
  FROM prime_assumption_sigils
  GROUP BY status, concept_status
  ORDER BY status, concept_status
`)
const rows = Array.isArray(result) ? result : result.rows
console.log(JSON.stringify(rows))
await postgresClient?.end()
