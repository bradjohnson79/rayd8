import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { assertLocalAssetDriver } from './core/access.js'

const assetRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../var/prime-assets',
)

function resolveKey(key: string) {
  const target = path.resolve(assetRoot, key)
  if (!target.startsWith(assetRoot)) {
    throw new Error('Invalid asset key.')
  }
  return target
}

export function writePrimeAsset(nodeEnv: string | undefined, key: string, bytes: Buffer) {
  assertLocalAssetDriver(nodeEnv)
  const target = resolveKey(key)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, bytes)
  return key
}

export function readPrimeAsset(nodeEnv: string | undefined, key: string) {
  assertLocalAssetDriver(nodeEnv)
  return readFileSync(resolveKey(key))
}

export function deletePrimeAsset(nodeEnv: string | undefined, key: string) {
  assertLocalAssetDriver(nodeEnv)
  rmSync(resolveKey(key), { force: true })
}
