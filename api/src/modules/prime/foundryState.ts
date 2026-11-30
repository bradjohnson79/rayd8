import { randomUUID } from 'node:crypto'
import { env } from '../../env.js'
import { claimLanguageIssues, PILOT_SIGILS, renderPilotSigil, type PilotSigil, type SigilStatus } from './core/catalog.js'
import {
  cancelPending,
  completeJob,
  enqueueIdempotent,
  failJob,
  foundryJobKey,
  pausePending,
  resumePaused,
  retryFailed,
  claimJob,
  type FoundryJob,
} from './core/jobs.js'
import { ASSUMPTION_PRESETS, type AssumptionPreset } from './core/presets.js'
import { CATALOG_APPROVAL, proposedCatalog, type ConceptStatus } from './core/proposedCatalog.js'
import { artDirectionFor } from './core/artDirection.js'
import { DEFAULT_STYLE_PROMPT, estimateBatchCost, FOUNDRY_IMAGE_MODEL, FOUNDRY_IMAGE_MODEL_NOTE, FOUNDRY_IMAGE_QUALITY, FOUNDRY_IMAGE_QUALITIES, FOUNDRY_IMAGE_SIZE, FOUNDRY_METADATA_MODEL } from './core/imagePlan.js'
import { hashEmbedding, retrieveSigils, type RetrievalQuery } from './core/retrieval.js'

export interface AuditEvent {
  id: string
  actorId: string | null
  sigilCode: string | null
  action: string
  detail: Record<string, unknown>
  createdAt: string
}

interface AssetDesign {
  primaryFamily: string
  secondaryFamily: string
  silhouette: string
  composition: string
  subtype?: string
  movement?: string
  strokeStructure?: string
  similarityWarnings?: Array<{ code: string; name: string; signals: string[] }>
  similarityReviewed?: boolean
  reviewFocus?: boolean
  strokeScale?: number
  spacing?: number
  symmetry?: number
  complexity?: number
  scale?: number
  margin?: number
}

interface AssetVersion {
  version: number
  svg: string
  hash: string
  pngKey?: string | null
  transparencyOk?: boolean
  reviewStatus?: 'pending' | 'approved' | 'rejected' | 'failed'
  design?: AssetDesign
  generationSource?: 'local_svg' | 'openai' | 'legacy_pilot'
  codesApplied?: boolean
  createdAt?: string | null
}

interface StoredSigil extends PilotSigil {
  conceptStatus: ConceptStatus
  versions: AssetVersion[]
  publishedVersion: number | null
  embedding: number[]
}

function seedSigils(): StoredSigil[] {
  return PILOT_SIGILS.map((sigil) => {
    const rendered = renderPilotSigil(sigil)
    return {
      ...sigil,
      versions: [{ version: 1, svg: rendered.svg, hash: rendered.hash, transparencyOk: true, generationSource: 'legacy_pilot', codesApplied: false, reviewStatus: sigil.status === 'published' ? 'approved' : undefined }],
      conceptStatus: 'approved_concept',
      publishedVersion: sigil.status === 'published' ? 1 : null,
      embedding: hashEmbedding(
        [sigil.name, sigil.description, ...sigil.primaryKeywords, ...sigil.synonyms].join(' '),
      ),
    }
  })
}

const sigils = seedSigils()
const reviewNotes = new Map<string, Record<string, string>>()
export const REVIEW_CRITERIA = [
  'Symbolic accuracy',
  'Artistic consistency',
  'Visual distinctiveness',
  'Transparency',
  'Small-size readability',
  'Metadata quality',
] as const
const conceptApprovals = new Set(proposedCatalog().map((entry) => entry.publicCode))
let jobs: FoundryJob[] = []
const presets: AssumptionPreset[] = ASSUMPTION_PRESETS.map((preset) => ({ ...preset, sigilCodes: [...preset.sigilCodes] }))
const audits: AuditEvent[] = []
const foundrySettings = {
  stylePrompt: DEFAULT_STYLE_PROMPT,
  concurrency: 1,
  dailySpendLimitUsd: null as number | null,
  unitCostAssumptionUsd: null as number | null,
}
let assumedImageSpendUsd = 0

function audit(action: string, sigilCode: string | null, actorId: string | null, detail: Record<string, unknown>) {
  audits.push({
    id: randomUUID(),
    actorId,
    sigilCode,
    action,
    detail,
    createdAt: new Date().toISOString(),
  })
}

export function listFoundrySigils() {
  return sigils.map((sigil) => {
    const publishedAsset = sigil.versions.find((version) => version.version === sigil.publishedVersion)
    const activeAsset = sigil.status === 'published' ? publishedAsset : sigil.versions.at(-1)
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
      status: sigil.status,
      conceptStatus: conceptApprovals.has(sigil.publicCode) ? 'approved_concept' : 'draft',
      publishedVersion: sigil.publishedVersion,
      versionCount: sigil.versions.length,
      transparencyOk: activeAsset?.transparencyOk ?? null,
      svg: activeAsset?.svg ?? '',
      grades: reviewNotes.get(sigil.publicCode) ?? {},
      versions: sigil.versions.map((version) => ({
        version: version.version,
        svg: version.svg,
        hash: version.hash,
        transparencyOk: version.transparencyOk ?? null,
        pngKey: version.pngKey ?? null,
        design: version.design ?? null,
        generationSource: version.generationSource ?? 'legacy_pilot',
        codesApplied: version.codesApplied === true,
        reviewStatus: version.reviewStatus ?? null,
        createdAt: version.createdAt ?? null,
      })),
    }
  })
}

export function installDurableVersions(groups: Array<{
  publicCode: string
  status: string
  publishedVersion: number | null
  versions: AssetVersion[]
}>) {
  for (const group of groups) {
    const sigil = sigils.find((entry) => entry.publicCode === group.publicCode) ?? ensureDraftFromCatalog(group.publicCode)
    if (!sigil) continue
    if (group.versions.length > 0) sigil.versions = group.versions
    else if (group.status === 'published' || group.status === 'approved') sigil.versions = []
    if (group.status === 'published' || group.status === 'approved' || group.status === 'pending_review' || group.status === 'rejected' || group.status === 'generation_failed' || group.status === 'draft') {
      sigil.status = group.status
    }
    sigil.publishedVersion = group.publishedVersion
  }
}

export function rememberCodesApplied(publicCode: string, version: number, codesApplied: boolean) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  const asset = sigil?.versions.find((entry) => entry.version === version)
  if (!asset) return false
  asset.codesApplied = codesApplied
  return true
}

export function applyFoundryRuntime(input: { dailySpendLimitUsd: number | null; unitCostAssumptionUsd: number | null; assumedImageSpendUsd: number }) {
  foundrySettings.dailySpendLimitUsd = input.dailySpendLimitUsd
  foundrySettings.unitCostAssumptionUsd = input.unitCostAssumptionUsd
  assumedImageSpendUsd = input.assumedImageSpendUsd
}

export function foundryRuntimeSnapshot() {
  return {
    dailySpendLimitUsd: foundrySettings.dailySpendLimitUsd,
    unitCostAssumptionUsd: foundrySettings.unitCostAssumptionUsd,
    assumedImageSpendUsd,
  }
}

export function recordReviewNote(input: {
  publicCode: string
  criterion: string
  value: '' | 'pass' | 'needs' | 'fail'
  actorId: string | null
}) {
  const sigil = sigils.find((entry) => entry.publicCode === input.publicCode)
  if (!sigil) return { error: 'Sigil was not found.' as const }
  if (!REVIEW_CRITERIA.includes(input.criterion as (typeof REVIEW_CRITERIA)[number])) {
    return { error: 'Unknown review criterion.' as const }
  }
  const next = { ...(reviewNotes.get(input.publicCode) ?? {}) }
  if (input.value) next[input.criterion] = input.value
  else delete next[input.criterion]
  reviewNotes.set(input.publicCode, next)
  audit('review-note', input.publicCode, input.actorId, { criterion: input.criterion, value: input.value })
  return { publicCode: input.publicCode, grades: next }
}

export function publishedFoundrySigils() {
  return listFoundrySigils().filter((sigil) => sigil.status === 'published')
}

export function reviewSigil(input: {
  publicCode: string
  status: Extract<SigilStatus, 'approved' | 'rejected' | 'published' | 'archived'>
  actorId: string | null
}) {
  const sigil = sigils.find((entry) => entry.publicCode === input.publicCode)
  if (!sigil) {
    return null
  }

  const latest = sigil.versions.at(-1)
  if (input.status === 'published' && latest?.transparencyOk === false) {
    return { error: 'A failed transparency check cannot be published.' as const }
  }
  if (input.status === 'published' && !conceptApprovals.has(sigil.publicCode)) {
    return { error: 'Approve the concept before publishing artwork.' as const }
  }
  const versionApproved =
    latest?.reviewStatus === 'approved' ||
    (latest?.reviewStatus === undefined && (sigil.status === 'approved' || sigil.status === 'published'))
  if (input.status === 'approved' || input.status === 'rejected') {
    if (latest) latest.reviewStatus = input.status === 'approved' ? 'approved' : 'rejected'
    if (sigil.status !== 'published') sigil.status = input.status
    audit('review', sigil.publicCode, input.actorId, { from: sigil.status, to: input.status, version: latest?.version ?? null })
    return { sigil: listFoundrySigils().find((entry) => entry.publicCode === input.publicCode) }
  }
  if (input.status === 'published' && !versionApproved) {
    return { error: 'Approve this artwork version before publishing.' as const }
  }

  const previous = sigil.status
  sigil.status = input.status
  if (input.status === 'published') {
    sigil.publishedVersion = sigil.versions[sigil.versions.length - 1]?.version ?? 1
  }
  audit('review', sigil.publicCode, input.actorId, { from: previous, to: input.status })
  return { sigil: listFoundrySigils().find((entry) => entry.publicCode === input.publicCode) }
}

export function rollbackSigil(publicCode: string, version: number, actorId: string | null) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  const asset = sigil?.versions.find((entry) => entry.version === version)
  if (!sigil || !asset) {
    return null
  }

  sigil.publishedVersion = version
  sigil.status = 'published'
  audit('rollback', publicCode, actorId, { version })
  return { publishedVersion: version }
}

export function enqueueFoundryJobs(codes: string[], operation: 'generate' | 'regenerate') {
  const created: FoundryJob[] = []
  for (const code of codes) {
    const nonce = operation === 'regenerate' ? Date.now() : 0
    const job: FoundryJob = {
      id: randomUUID(),
      idempotencyKey: foundryJobKey(code, 1, operation, nonce),
      sigilCode: code,
      operation,
      status: 'pending',
      attempts: 0,
      lastError: null,
    }
    const before = jobs.length
    jobs = enqueueIdempotent(jobs, job)
    if (jobs.length !== before || jobs.some((entry) => entry.id === job.id)) {
      created.push(jobs.find((entry) => entry.idempotencyKey === job.idempotencyKey) ?? job)
    }
  }
  return jobs
}

export function listFoundryJobs() {
  return jobs
}

export function pauseFoundryJobs() {
  jobs = pausePending(jobs)
  return jobs
}

export function resumeFoundryJobs() {
  jobs = resumePaused(jobs)
  return jobs
}

export function cancelFoundryJobs() {
  jobs = cancelPending(jobs)
  return jobs
}

export function retryFoundryJobs() {
  jobs = retryFailed(jobs)
  return jobs
}

export function tickFoundryQueue() {
  const pending = jobs.find((job) => job.status === 'pending')
  if (!pending) {
    return null
  }

  const running = claimJob(pending)
  jobs = jobs.map((job) => (job.id === running.id ? running : job))
  const sigil = sigils.find((entry) => entry.publicCode === running.sigilCode)
  if (!sigil) {
    const failed = failJob(running, 'Unknown sigil.')
    jobs = jobs.map((job) => (job.id === failed.id ? failed : job))
    return failed
  }

  const rendered = renderPilotSigil(sigil)
  const nextVersion = (sigil.versions.at(-1)?.version ?? 0) + (running.operation === 'regenerate' ? 1 : 0)
  if (running.operation === 'regenerate') {
    sigil.versions.push({ version: nextVersion, svg: rendered.svg, hash: rendered.hash })
    if (sigil.status === 'published' || sigil.status === 'approved') {
      sigil.status = 'pending_review'
    }
  } else if (sigil.versions.length === 0) {
    sigil.versions.push({ version: 1, svg: rendered.svg, hash: rendered.hash })
  }
  if (sigil.status === 'draft' || sigil.status === 'generation_failed') {
    sigil.status = 'pending_review'
  }
  const done = completeJob(running)
  jobs = jobs.map((job) => (job.id === done.id ? done : job))
  audit('generate', sigil.publicCode, null, { operation: running.operation, version: sigil.versions.at(-1)?.version })
  return done
}

export function searchFoundry(query: RetrievalQuery) {
  return retrieveSigils(sigils, query)
}

export function listFoundryPresets() {
  return presets
}

export function listFoundryAudits() {
  return audits
}

export function ensureDraftFromCatalog(code: string) {
  const existing = sigils.find((entry) => entry.publicCode === code)
  if (existing) {
    return existing
  }
  const concept = proposedCatalog().find((entry) => entry.publicCode === code)
  if (!concept) {
    return null
  }
  const rendered = renderPilotSigil(concept)
  const created: StoredSigil = {
    ...concept,
    status: 'draft',
    versions: [{ version: 1, svg: rendered.svg, hash: rendered.hash, transparencyOk: undefined }],
    conceptStatus: conceptApprovals.has(code) ? 'approved_concept' : 'draft',
    publishedVersion: null,
    embedding: hashEmbedding(
      [concept.name, concept.description, ...concept.primaryKeywords, ...concept.synonyms].join(' '),
    ),
  }
  sigils.push(created)
  return created
}

export function appendAssetVersion(input: {
  publicCode: string
  svg: string
  hash: string
  pngKey: string
  transparencyOk: boolean
  design?: AssetDesign
  generationSource?: 'local_svg' | 'openai' | 'legacy_pilot'
}) {
  const sigil = sigils.find((entry) => entry.publicCode === input.publicCode)
  if (!sigil) {
    return null
  }
  const version = (sigil.versions.at(-1)?.version ?? 0) + 1
  sigil.versions.push({
    version,
    svg: input.svg,
    hash: input.hash,
    pngKey: input.pngKey,
    transparencyOk: input.transparencyOk,
    reviewStatus: 'pending',
    design: input.design,
    generationSource: input.generationSource ?? 'local_svg',
    codesApplied: false,
    createdAt: new Date().toISOString(),
  })
  const keepsCurrentArtwork = sigil.status === 'published' || sigil.status === 'approved'
  if (!keepsCurrentArtwork) {
    sigil.status = input.transparencyOk ? 'pending_review' : 'generation_failed'
  }
  return { version, previousKept: sigil.versions.length > 1 }
}

export function updateFoundryMetadata(input: {
  publicCode: string
  description?: string
  assumptionStatement?: string
  primaryKeywords?: string[]
  synonyms?: string[]
  actorId: string | null
}) {
  const sigil = sigils.find((entry) => entry.publicCode === input.publicCode)
  if (!sigil) {
    return null
  }

  const claims = claimLanguageIssues(`${input.description ?? ''} ${input.assumptionStatement ?? ''}`)
  if (claims.length > 0) {
    return { error: 'Metadata cannot make a medical-efficacy claim.' as const }
  }
  if (input.description !== undefined) {
    sigil.description = input.description
  }
  if (input.assumptionStatement !== undefined) {
    sigil.assumptionStatement = input.assumptionStatement
  }
  if (input.primaryKeywords !== undefined) {
    sigil.primaryKeywords = input.primaryKeywords
  }
  if (input.synonyms !== undefined) {
    sigil.synonyms = input.synonyms
  }
  audit('metadata', sigil.publicCode, input.actorId, {})
  return listFoundrySigils().find((entry) => entry.publicCode === input.publicCode) ?? null
}

export function listCatalog() {
  return proposedCatalog().map((entry) => {
    const stored = sigils.find((sigil) => sigil.publicCode === entry.publicCode)
    const latest = stored?.versions.at(-1)
    const direction = artDirectionFor(entry)
    return {
      publicCode: entry.publicCode,
      name: entry.name,
      domain: entry.domain,
      category: entry.category,
      definition: entry.definition,
      description: stored?.description ?? entry.description,
      assumptionStatement: stored?.assumptionStatement ?? entry.assumptionStatement,
      primaryKeywords: stored?.primaryKeywords ?? entry.primaryKeywords,
      synonyms: stored?.synonyms ?? entry.synonyms,
      conceptStatus: conceptApprovals.has(entry.publicCode) ? ('approved_concept' as const) : ('draft' as const),
      artworkStatus: stored?.status ?? 'not_generated',
      artworkComplete: stored ? conceptArtworkComplete(stored) : false,
      transparencyOk: latest?.transparencyOk ?? null,
      versionCount: stored?.versions.length ?? 0,
      visualBrief: entry.visualBrief,
      visualMetaphor: direction.visualMetaphor,
      primaryMotif: direction.primaryMotif,
      primaryFamily: direction.primaryFamily,
      secondaryFamily: direction.secondaryFamily,
      silhouette: direction.silhouette,
      secondaryGeometry: direction.secondaryGeometry,
      priorVisualBrief: direction.priorVisualBrief,
      overlapNote: entry.overlapNote,
      stagedDescription: entry.stagedDescription,
      stagedVisualBrief: entry.stagedVisualBrief,
    }
  })
}

export function approveCatalogConcepts(codes: string[], actorId: string | null) {
  const accepted: string[] = []
  for (const code of codes) {
    if (!proposedCatalog().some((entry) => entry.publicCode === code) || conceptApprovals.has(code)) continue
    conceptApprovals.add(code)
    accepted.push(code)
    audit('approve-concept', code, actorId, {})
  }
  return { accepted, catalogApproval: CATALOG_APPROVAL }
}

function versionCountsAsComplete(sigil: StoredSigil, version: AssetVersion) {
  if (version.transparencyOk === false || version.reviewStatus === 'rejected' || version.reviewStatus === 'pending') return false
  if (version.reviewStatus === 'approved') return true
  if (sigil.status === 'published' && sigil.publishedVersion === version.version) return true
  return sigil.status === 'approved' && sigil.publishedVersion == null
}

export function conceptArtworkComplete(sigil: StoredSigil) {
  return sigil.versions.some((version) => versionCountsAsComplete(sigil, version))
}

export function completedConceptCodes() {
  return proposedCatalog()
    .filter((entry) => {
      const stored = sigils.find((sigil) => sigil.publicCode === entry.publicCode)
      return stored ? conceptArtworkComplete(stored) : false
    })
    .map((entry) => entry.publicCode)
}

export function foundryProgress(extraCompleted: string[] = []) {
  const catalog = proposedCatalog()
  const completed = new Set([...completedConceptCodes(), ...extraCompleted]).size
  return { total: catalog.length, completed, remaining: catalog.length - completed }
}

export function selectReviewVersion(publicCode: string, version: number) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  const asset = sigil?.versions.find((entry) => entry.version === version)
  if (!sigil || !asset) return null
  for (const entry of sigil.versions) {
    entry.design = { ...(entry.design ?? { primaryFamily: '', secondaryFamily: '', silhouette: '', composition: '' }), reviewFocus: entry.version === version }
  }
  audit('review-focus', publicCode, null, { version })
  return { publicCode, version }
}

export function markSimilarityReviewed(publicCode: string, version: number) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  const asset = sigil?.versions.find((entry) => entry.version === version)
  if (!sigil || !asset) return null
  asset.design = { ...(asset.design ?? { primaryFamily: '', secondaryFamily: '', silhouette: '', composition: '' }), similarityReviewed: true }
  audit('similarity-reviewed', publicCode, null, { version })
  return { publicCode, version, similarityReviewed: true }
}

export function foundrySettingsView() {
  return {
    ...foundrySettings,
    assumedImageSpendUsd,
    imageModel: FOUNDRY_IMAGE_MODEL,
    imageModelNote: FOUNDRY_IMAGE_MODEL_NOTE,
    imageSize: FOUNDRY_IMAGE_SIZE,
    imageQuality: FOUNDRY_IMAGE_QUALITY,
    imageQualities: [...FOUNDRY_IMAGE_QUALITIES],
    metadataModel: FOUNDRY_METADATA_MODEL,
    liveImageExecution: false,
    testImageExecution: true,
    generateAllAuthorized: env.PRIME_FOUNDRY_GENERATE_ALL === 'true',
    estimate: estimateBatchCost(1, foundrySettings.unitCostAssumptionUsd),
  }
}

export function updateFoundrySettings(input: {
  stylePrompt?: string
  concurrency?: number
  dailySpendLimitUsd?: number | null
  unitCostAssumptionUsd?: number | null
  actorId: string | null
}) {
  if (input.stylePrompt !== undefined) foundrySettings.stylePrompt = input.stylePrompt.slice(0, 800)
  if (input.concurrency !== undefined) foundrySettings.concurrency = Math.min(2, Math.max(1, Math.round(input.concurrency)))
  if (input.dailySpendLimitUsd !== undefined) foundrySettings.dailySpendLimitUsd = input.dailySpendLimitUsd
  if (input.unitCostAssumptionUsd !== undefined) foundrySettings.unitCostAssumptionUsd = input.unitCostAssumptionUsd
  audit('settings', null, input.actorId, {})
  return foundrySettingsView()
}

export function reserveImageSpend(quantity: number) {
  const estimate = estimateBatchCost(quantity, foundrySettings.unitCostAssumptionUsd)
  if (
    estimate.totalUsd !== null &&
    foundrySettings.dailySpendLimitUsd !== null &&
    assumedImageSpendUsd + estimate.totalUsd > foundrySettings.dailySpendLimitUsd
  ) {
    return { ok: false as const, error: 'This batch exceeds the administrator daily spending limit.', estimate }
  }
  if (estimate.totalUsd !== null) assumedImageSpendUsd += estimate.totalUsd
  return { ok: true as const, estimate }
}

export function sigilAsset(publicCode: string, version?: number) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  if (!sigil) return null
  const asset = version ? sigil.versions.find((entry) => entry.version === version) : sigil.versions.find((entry) => entry.version === sigil.publishedVersion) ?? sigil.versions.at(-1)
  if (!asset) return null
  return {
    publicCode,
    status: sigil.status,
    publishedVersion: sigil.publishedVersion,
    version: asset.version,
    svg: asset.svg,
    hash: asset.hash,
    pngKey: asset.pngKey ?? null,
    transparencyOk: asset.transparencyOk ?? null,
  }
}

export function revertSigilReview(publicCode: string, status: SigilStatus, publishedVersion: number | null) {
  const sigil = sigils.find((entry) => entry.publicCode === publicCode)
  if (!sigil) return null
  sigil.status = status
  sigil.publishedVersion = publishedVersion
  return { publicCode, status }
}
