export const PRIME_DEV_BRANCH_ID = 'br-ancient-field-akraf912'
export const PRODUCTION_BRANCH_ID = 'br-dark-tooth-akeka7zu'

export function developmentWriteAllowed(input: {
  nodeEnv: string | undefined
  branchId: string | null
  localDatabase: boolean
}) {
  if (input.nodeEnv === 'production' || input.localDatabase) {
    return true
  }

  return input.branchId === PRIME_DEV_BRANCH_ID && input.branchId !== PRODUCTION_BRANCH_ID
}

export function isLocalDatabaseUrl(url: string | undefined) {
  if (!url) {
    return false
  }

  return url.includes('localhost') || url.includes('127.0.0.1')
}

export function primeDevWriteAllowed(input: {
  nodeEnv: string | undefined
  primeEnabled: boolean
  branchId: string | null | undefined
}) {
  return (
    input.nodeEnv !== 'production' &&
    input.primeEnabled &&
    input.branchId === PRIME_DEV_BRANCH_ID &&
    input.branchId !== PRODUCTION_BRANCH_ID
  )
}

export function missingSigilCodes(
  prescription: { playlists: Record<string, Array<{ sigilCode: string }>> },
  allowed: Set<string>,
) {
  const codes = Object.values(prescription.playlists).flatMap((playlist) => playlist.map((item) => item.sigilCode))
  return [...new Set(codes.filter((code) => !allowed.has(code)))]
}

export function readBranchId(result: unknown) {
  const row = Array.isArray(result)
    ? result[0]
    : result && typeof result === 'object' && 'rows' in result && Array.isArray(result.rows)
      ? result.rows[0]
      : null
  if (!row || typeof row !== 'object') {
    return null
  }
  const value = 'branch_id' in row ? row.branch_id : null
  return typeof value === 'string' && value.startsWith('br-') ? value : null
}
