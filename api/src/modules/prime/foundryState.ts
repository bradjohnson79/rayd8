import { randomUUID } from 'node:crypto'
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
import { proposedCatalog } from './core/proposedCatalog.js'
import { hashEmbedding, retrieveSigils, type RetrievalQuery } from './core/retrieval.js'

export interface AuditEvent {
  id: string
  actorId: string | null
  sigilCode: string | null
  action: string
  detail: Record<string, unknown>
  createdAt: string
}

interface AssetVersion {
  version: number
  svg: string
  hash: string
  pngKey?: string | null
  transparencyOk?: boolean
}

interface StoredSigil extends PilotSigil {
  versions: AssetVersion[]
  publishedVersion: number | null
  embedding: number[]
}

function seedSigils(): StoredSigil[] {
  return PILOT_SIGILS.map((sigil) => {
    const rendered = renderPilotSigil(sigil)
    return {
      ...sigil,
      versions: [{ version: 1, svg: rendered.svg, hash: rendered.hash }],
      publishedVersion: sigil.status === 'published' ? 1 : null,
      embedding: hashEmbedding(
        [sigil.name, sigil.description, ...sigil.primaryKeywords, ...sigil.synonyms].join(' '),
      ),
    }
  })
}

const sigils = seedSigils()
let jobs: FoundryJob[] = []
const presets: AssumptionPreset[] = ASSUMPTION_PRESETS.map((preset) => ({ ...preset, sigilCodes: [...preset.sigilCodes] }))
const audits: AuditEvent[] = []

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
  return sigils.map((sigil) => ({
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
    publishedVersion: sigil.publishedVersion,
    versionCount: sigil.versions.length,
    svg: sigil.versions[sigil.versions.length - 1]?.svg ?? '',
  }))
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

  if (input.status === 'published' && sigil.status !== 'approved' && sigil.status !== 'published') {
    return { error: 'Only an approved sigil can be published.' as const }
  }
  const latest = sigil.versions.at(-1)
  if (input.status === 'published' && latest?.transparencyOk === false) {
    return { error: 'A failed transparency check cannot be published.' as const }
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
  })
  if (!input.transparencyOk) {
    sigil.status = 'generation_failed'
  } else if (sigil.status === 'draft' || sigil.status === 'published' || sigil.status === 'approved') {
    sigil.status = 'pending_review'
  }
  return { version, previousKept: sigil.versions.length > 1 }
}

export function updateFoundryMetadata(input: {
  publicCode: string
  description?: string
  assumptionStatement?: string
  primaryKeywords?: string[]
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
  audit('metadata', sigil.publicCode, input.actorId, {})
  return listFoundrySigils().find((entry) => entry.publicCode === input.publicCode) ?? null
}
