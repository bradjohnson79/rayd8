import { readFileSync } from 'node:fs'
import { postgresClient, db } from '../src/db/client.js'
import { connectedBranchId } from '../src/db/devWriteGuard.js'
import { PRIME_DEV_BRANCH_ID } from '../src/modules/prime/primeDevGuard.js'
import { primeDevWriteAllowed } from '../src/modules/prime/primeDevGuard.js'
import { env } from '../src/env.js'

const branchId = await connectedBranchId()
if (!primeDevWriteAllowed({ nodeEnv: env.NODE_ENV, primeEnabled: env.PRIME_ENABLED === 'true', branchId })) {
  throw new Error(`Refusing migration. Connected branch is ${branchId ?? 'unknown'}.`)
}
if (branchId !== PRIME_DEV_BRANCH_ID) {
  throw new Error('Refusing migration because the branch is not prime-dev.')
}
if (!db || !postgresClient) throw new Error('Database is not connected.')
const script = readFileSync(new URL('../drizzle/0027_prime_foundry_durable.sql', import.meta.url), 'utf8')
await postgresClient.unsafe(script)
console.log(JSON.stringify({ applied: '0027_prime_foundry_durable', branchId }))
await postgresClient?.end()
