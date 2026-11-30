#!/usr/bin/env node
/**
 * Fails when the Sigil Foundry interaction manifest is missing a required
 * control, leaves a control unmarked, or records FAIL.
 * BLOCKED is accepted only for a paid, live, production, or absent-job path.
 */
import { readFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const manifestPath = resolve(root, 'docs/prime/foundry-interaction-manifest.json')
const required = [
  'Catalog search',
  'Catalog domain',
  'Catalog subcategory',
  'Generate 3 Sigils',
  'Test concept selectors',
  'Batch size',
  'Custom batch quantity',
  'Prepare Batch',
  'Advanced Settings',
  'Quality override',
  'Prepare confirmation',
  'Cancel confirmation',
  'Refresh jobs',
  'Compare test sigils',
  'View full size',
  'Save metadata',
  'Approve artwork',
  'Publish guard',
  'Review checklist',
  'Version selector',
  'Search published',
  'Search domain',
  'Save settings',
  'Foundry tabs',
  'Live image generation',
  'Cancel remaining',
  'Retry failed',
  'Generate All',
  'Local SVG Generation',
  'OpenAI Image Generation',
  'Codes Applied',
  'Pause Generate All',
  'Resume Generate All',
  'Cancel Remaining Generate All',
  'Retry Failed Generate All',
]

const blockedReason = /paid|live image|not live|production|no batch|no queued/i
const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
const controls = Array.isArray(manifest.controls) ? manifest.controls : []
const byName = new Map(controls.map((entry) => [entry.control, entry]))
const failures = []

for (const name of required) {
  const entry = byName.get(name)
  if (!entry) {
    failures.push(`${name}: missing from the manifest`)
    continue
  }
  if (!entry.intended || !entry.expected || !entry.failure) failures.push(`${name}: incomplete inventory`)
  if (!['PASS', 'FAIL', 'BLOCKED'].includes(entry.status)) failures.push(`${name}: unmarked`)
  if (entry.status === 'FAIL') failures.push(`${name}: FAIL ${entry.evidence ?? ''}`)
  if (entry.status === 'BLOCKED' && !blockedReason.test(String(entry.evidence ?? ''))) {
    failures.push(`${name}: BLOCKED without a paid, live, production, or absent-job reason`)
  }
}

if (failures.length > 0) {
  console.error(failures.join('\n'))
  process.exit(1)
}

const counts = controls.reduce((total, entry) => {
  total[entry.status] = (total[entry.status] ?? 0) + 1
  return total
}, {})
console.log(JSON.stringify({ ok: true, controls: controls.length, counts, verdict: manifest.verdict ?? null }))
