import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const CODE = /^[A-Z][A-Z0-9]*-[A-Z0-9]+-\d{3}$/

export function candidateSigilDir() {
  return resolve(dirname(fileURLToPath(import.meta.url)), '../../../var/foundry-v4-diversity/svgs')
}

export function listCandidateSigilCodes() {
  const dir = candidateSigilDir()
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((name) => name.endsWith('.svg'))
    .map((name) => name.slice(0, -4))
    .filter((code) => CODE.test(code))
    .sort()
}

export function readCandidateCollection() {
  return listCandidateSigilCodes().flatMap((code) => {
    const svg = readCandidateSigil(code)
    return svg ? [{ code, svg }] : []
  })
}

export function readCandidateSigil(code: string) {
  if (!CODE.test(code)) return null
  const dir = candidateSigilDir()
  const file = resolve(dir, `${code}.svg`)
  if (file !== join(dir, `${code}.svg`)) return null
  if (!existsSync(file)) return null
  const svg = readFileSync(file, 'utf8')
  if (!svg.includes('<svg') || /<script/i.test(svg)) return null
  return svg
}
