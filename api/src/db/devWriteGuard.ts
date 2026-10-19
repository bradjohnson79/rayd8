import { sql } from 'drizzle-orm'
import { db } from './client.js'
import { env } from '../env.js'
import { developmentWriteAllowed, isLocalDatabaseUrl, readBranchId } from '../modules/prime/primeDevGuard.js'

let cachedBranchId: string | null | undefined

export class ProductionWriteBlocked extends Error {
  constructor() {
    super('Development account sync cannot write to the production database.')
    this.name = 'ProductionWriteBlocked'
  }
}

export async function connectedBranchId() {
  if (cachedBranchId !== undefined) {
    return cachedBranchId
  }

  if (!db) {
    cachedBranchId = null
    return null
  }

  try {
    const result = await db.execute(sql`SELECT current_setting('neon.branch_id', true) AS branch_id`)
    cachedBranchId = readBranchId(result)
  } catch {
    cachedBranchId = null
  }

  return cachedBranchId
}

export async function assertDevelopmentDatabaseWritable() {
  const allowed = developmentWriteAllowed({
    nodeEnv: env.NODE_ENV,
    branchId: await connectedBranchId(),
    localDatabase: isLocalDatabaseUrl(env.DATABASE_URL),
  })

  if (!allowed) {
    throw new ProductionWriteBlocked()
  }
}
