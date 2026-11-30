import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '@clerk/react'
import { PrimeSigilFrame } from '../../features/prime/PrimeSigilFrame'
import { apiRequest } from '../../services/api'
import { FoundryV2Panel } from './FoundryV2Panel'
import { FoundryV3Panel } from './FoundryV3Panel'

const HIT = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 text-sm'

const TABS = ['Catalog', 'Generate', 'Jobs', 'Review', 'Published', 'Search', 'Settings', 'V2', 'V3'] as const

function estimateNote(settings: Record<string, unknown> | null) {
  const estimate = settings?.estimate
  if (!estimate || typeof estimate !== 'object') return 'Unavailable until an administrator sets a unit assumption. This is not a provider invoice.'
  const note = 'note' in estimate ? String(estimate.note) : ''
  const label = 'label' in estimate ? String(estimate.label) : 'unavailable'
  return `${label}. ${note}`
}

function diversityFlags(result: Record<string, unknown>) {
  const diversity = result.diversity
  if (!diversity || typeof diversity !== 'object' || !('flags' in diversity)) return ''
  const flags = (diversity as { flags?: unknown[] }).flags ?? []
  if (!flags.length) return ''
  return ` ${flags.length} similar silhouette${flags.length === 1 ? '' : 's'} flagged for review. Nothing was regenerated.`
}

function foundryNotice(result: Record<string, unknown>) {
  if (typeof result.error === 'string') return result.error
  if (result.skipped === true) return 'This design matches the current version. No extra copy was stored.'
  if (result.published === false && typeof result.version === 'number') return `Saved version ${result.version}. It is not published, and Codes Applied starts unchecked.`
  if (result.similarityReviewed === true) return 'Similarity warning marked reviewed.'
  if (result.stored === 'prime-dev') return 'Published on the development database. The live image was not called.'
  const item = result.item
  if (item && typeof item === 'object' && 'report' in item) {
    const row = item as { report?: { ok?: boolean } | null; error?: string | null; liveImageCall?: boolean }
    if (row.error) return row.error
    if (row.liveImageCall && row.report) {
      return row.report.ok ? 'Image saved for review. It is not published.' : 'Image was created but failed the transparency check, so it cannot be published.'
    }
    if (row.report) return row.report.ok ? 'Local item finished. Transparency passed.' : 'Local item finished. Transparency failed, so it cannot be published.'
    return 'No queued item was waiting.'
  }
  const batch = result.batch
  if (batch && typeof batch === 'object' && 'status' in batch) {
    const status = String((batch as { status?: string }).status)
    const mode = String((batch as { mode?: string }).mode ?? 'batch')
    return mode === 'svg' ? `Local geometric batch ${status}. OpenAI was not called.` : `${mode} batch ${status}.`
  }
  if (result.created === true) return 'Generate All started. Artwork stays unpublished until you approve it.'
  if (result.created === false && result.job) return 'The existing Generate All job was kept. No second run was created.'
  if (result.codesApplied === true || result.codesApplied === false) return result.codesApplied ? 'Codes Applied saved.' : 'Codes Applied cleared.'
  if (result.sigil) return 'Artwork review updated. Publication stays a separate action.'
  if (result.versions && result.publicCode && typeof result.description === 'string') return 'Metadata saved.'
  if (result.grades && result.publicCode) return 'Review note saved.'
  if (typeof result.stylePrompt === 'string') return 'Settings saved.'
  return 'Foundry updated.'
}

function costLine(settings: Record<string, unknown> | null, count: number) {
  const estimate = settings?.estimate
  const unit = estimate && typeof estimate === 'object' && 'totalUsd' in estimate && typeof estimate.totalUsd === 'number' ? estimate.totalUsd : null
  if (unit === null) return `Cost unavailable for ${count} images. This is not a provider invoice.`
  return `Estimated $${(Math.round(count * unit * 100) / 100).toFixed(2)} USD for ${count} images. This is an administrator assumption, not an invoice.`
}

interface ConceptRow {
  publicCode: string
  name: string
  domain: string
  category: string
  definition: string
  description: string
  assumptionStatement: string
  primaryKeywords: string[]
  synonyms: string[]
  conceptStatus: string
  artworkStatus: string
  artworkComplete?: boolean
  transparencyOk: boolean | null
  versionCount: number
  visualBrief?: string
  visualMetaphor?: string
  primaryMotif?: string
  primaryFamily?: string
  secondaryFamily?: string
  secondaryGeometry?: string
  overlapNote?: string | null
  stagedDescription?: string | null
}

interface StoredSigil {
  publicCode: string
  name: string
  domain: string
  category: string
  description: string
  assumptionStatement: string
  primaryKeywords: string[]
  synonyms: string[]
  status: string
  conceptStatus: string
  publishedVersion: number | null
  versionCount: number
  transparencyOk: boolean | null
  svg: string
  grades?: Record<string, string>
  versions: Array<{ version: number; svg?: string; hash?: string; transparencyOk: boolean | null; pngKey: string | null; design?: { primaryFamily: string; secondaryFamily: string; silhouette: string; subtype?: string; similarityWarnings?: Array<{ code: string; name: string; signals: string[] }>; similarityReviewed?: boolean; reviewFocus?: boolean } | null; generationSource?: string; codesApplied?: boolean; reviewStatus?: string | null; createdAt?: string | null }>
}

function currentAsset(sigil: StoredSigil) {
  return sigil.versions.find((version) => version.version === sigil.publishedVersion) ?? sigil.versions.at(-1) ?? null
}

function withCodesApplied(sigils: StoredSigil[], publicCode: string, version: number, codesApplied: boolean) {
  return sigils.map((sigil) => sigil.publicCode === publicCode
    ? { ...sigil, versions: sigil.versions.map((item) => item.version === version ? { ...item, codesApplied } : item) }
    : sigil)
}

function reviewAsset(sigil: StoredSigil) {
  return sigil.versions.find((version) => version.design?.reviewFocus) ?? sigil.versions.at(-1) ?? null
}

export function SigilFoundryPage() {
  const { getToken } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Catalog')
  const [notice, setNotice] = useState('The three-sigil test can generate images. Larger batches stay closed.')
  const [busy, setBusy] = useState(false)
  const [concepts, setConcepts] = useState<ConceptRow[]>([])
  const [sigils, setSigils] = useState<StoredSigil[]>([])
  const [domain, setDomain] = useState('')
  const [category, setCategory] = useState('')
  const [query, setQuery] = useState('')
  const [quantity, setQuantity] = useState(10)
  const [bulkDomain, setBulkDomain] = useState('')
  const [includeCompleted, setIncludeCompleted] = useState(false)
  const [showSelected, setShowSelected] = useState(false)
  const [reservedCodes, setReservedCodes] = useState<string[]>([])
  const [progress, setProgress] = useState({ total: 374, completed: 0, remaining: 374 })
  const [testCodes, setTestCodes] = useState(['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001'])
  const [testQuery, setTestQuery] = useState('')
  const [testQuality, setTestQuality] = useState<'low' | 'medium' | 'high'>('low')
  const [testStyle, setTestStyle] = useState('')
  const [testNote, setTestNote] = useState('')
  const [grades, setGrades] = useState<Record<string, Record<string, string>>>({})
  const [reviewCodes, setReviewCodes] = useState<string[] | null>(null)
  const [summary, setSummary] = useState<{ kind: 'test' | 'bulk'; codes: string[]; completed: number; failed: number; prepared: boolean; message: string } | null>(null)
  const [confirm, setConfirm] = useState<{ mode: 'image' | 'svg'; purpose: 'test' | 'bulk'; quantity: number; codes: string[]; selection: 'remaining' | 'explicit'; title: string } | null>(null)
  const [preview, setPreview] = useState<StoredSigil | null>(null)
  const [previewVersion, setPreviewVersion] = useState<number | null>(null)
  const [compareVersion, setCompareVersion] = useState<number | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [editPreview, setEditPreview] = useState('')
  const [background, setBackground] = useState<'dark' | 'light' | 'checker'>('checker')
  const [settings, setSettings] = useState<Record<string, unknown> | null>(null)
  const [generateMode, setGenerateMode] = useState<'svg' | 'image'>('svg')
  const [allJob, setAllJob] = useState<Record<string, unknown> | null>(null)
  const [samples, setSamples] = useState<{ certification: { error: string | null; concepts: Array<{ name: string; publicCode: string; domain: string; primaryFamily: string; secondaryFamily: string }> }; cancelTest: { error: string | null; concepts: Array<{ name: string }> } } | null>(null)
  const [savingVersion, setSavingVersion] = useState<string | null>(null)
  const [allConfirm, setAllConfirm] = useState<{ mode: 'svg' | 'image'; preview: Record<string, unknown> } | null>(null)
  const [codeFilter, setCodeFilter] = useState<'all' | 'applied' | 'open'>('all')
  const [publishedDomain, setPublishedDomain] = useState<'' | 'physical' | 'emotional' | 'mental' | 'causal'>('')
  const [codeSort, setCodeSort] = useState<'name' | 'code' | 'domain' | 'status' | 'codes' | 'date'>('name')

  async function load() {
    const token = await getToken()
    const [catalog, library, config, generation] = await Promise.all([
      apiRequest<{ concepts: ConceptRow[]; progress?: { total: number; completed: number; remaining: number }; reservedCodes?: string[] }>('/api/admin/prime/foundry/catalog', { method: 'GET' }, token),
      apiRequest<{ sigils: StoredSigil[] }>('/api/admin/prime/foundry/sigils', { method: 'GET' }, token),
      apiRequest<Record<string, unknown>>('/api/admin/prime/foundry/settings', { method: 'GET' }, token),
      apiRequest<{ job: Record<string, unknown> | null; preview: Record<string, unknown>; certification: { error: string | null; concepts: Array<{ name: string; publicCode: string; domain: string; primaryFamily: string; secondaryFamily: string }> }; cancelTest: { error: string | null; concepts: Array<{ name: string }> } }>('/api/admin/prime/foundry/generate-all', { method: 'GET' }, token),
    ])
    setConcepts(catalog.concepts)
    setSigils(library.sigils)
    setAllJob(generation.job)
    setSamples({ certification: generation.certification, cancelTest: generation.cancelTest })
    setGrades(Object.fromEntries(library.sigils.map((sigil) => [sigil.publicCode, sigil.grades ?? {}])))
    setSettings(config)
    if (catalog.progress) setProgress(catalog.progress)
    setReservedCodes(catalog.reservedCodes ?? [])
    setTestStyle((current) => current || String(config.stylePrompt ?? ''))
    setPreview((current) => current ? library.sigils.find((sigil) => sigil.publicCode === current.publicCode) ?? current : current)
    return library.sigils
  }

  useEffect(() => {
    void load().catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Foundry data did not load.'))
  }, [getToken])

  useEffect(() => {
    const status = allJob && typeof allJob.status === 'string' ? allJob.status : ''
    if (status !== 'pending' && status !== 'running') return
    const timer = window.setInterval(() => {
      void load().catch(() => undefined)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [allJob])

  const categories = useMemo(() => [...new Set(concepts.filter((entry) => !domain || entry.domain === domain).map((entry) => entry.category))], [concepts, domain])
  const visible = concepts.filter((entry) => {
    const domainOk = !domain || entry.domain === domain
    const categoryOk = !category || entry.category === category
    const text = `${entry.name} ${entry.publicCode} ${entry.definition}`.toLowerCase()
    return domainOk && categoryOk && text.includes(query.toLowerCase())
  })
  const reserved = new Set(reservedCodes)
  const bulkPool = concepts.filter((entry) => (!bulkDomain || entry.domain === bulkDomain) && !reserved.has(entry.publicCode))
  const bulkPick = [...bulkPool.filter((entry) => !entry.artworkComplete), ...(includeCompleted ? bulkPool.filter((entry) => entry.artworkComplete) : [])].slice(0, quantity)
  const modelReady = !settings?.imageModel || settings.imageModel === 'gpt-image-2'
  const testReady = settings?.testImageExecution === true
  const liveReady = settings?.liveImageExecution === true
  const testAction = testReady ? 'Generate 3 Sigils' : 'Prepare 3-Sigil Test'
  const bulkAction = liveReady ? 'Generate Batch' : 'Prepare Batch'
  const qualityLabel = testQuality === 'high' ? 'High Quality' : testQuality === 'medium' ? 'Medium Quality' : 'Low Quality'
  const jobStatus = typeof allJob?.status === 'string' ? allJob.status : ''
  const jobActive = jobStatus === 'pending' || jobStatus === 'running' || jobStatus === 'paused'
  const failedCount = Number((allJob?.usage as { failed?: number } | undefined)?.failed ?? 0)

  function rememberCodes(publicCode: string, version: number, codesApplied: boolean) {
    setSigils((current) => withCodesApplied(current, publicCode, version, codesApplied))
    setPreview((current) => current?.publicCode === publicCode
      ? { ...current, versions: current.versions.map((item) => item.version === version ? { ...item, codesApplied } : item) }
      : current)
  }

  async function request(path: string, body: unknown, timeoutMs = 15_000) {
    const token = await getToken()
    return apiRequest<Record<string, unknown>>(path, { method: 'POST', body: JSON.stringify(body) }, token, { timeoutMs })
  }

  async function post(path: string, body: unknown, timeoutMs = 15_000) {
    const result = await request(path, body, timeoutMs)
    setNotice(foundryNotice(result))
    const latest = await load()
    if (typeof result.version === 'number' && typeof result.publicCode === 'string') {
      const saved = latest.find((sigil) => sigil.publicCode === result.publicCode)
      if (saved?.versions.some((version) => version.version === result.version)) setPreviewVersion(result.version)
    }
    return result
  }

  async function submitConfirm() {
    if (!confirm || busy) return
    const pending = confirm
    setConfirm(null)
    setBusy(true)
    try {
    if (testStyle.trim()) {
      await post('/api/admin/prime/foundry/settings', { stylePrompt: testStyle, concurrency: Number(settings?.concurrency ?? 1) })
    }
    if (pending.mode === 'svg') {
      const created = await post('/api/admin/prime/foundry/batches', {
        action: 'create',
        mode: 'svg',
        purpose: pending.purpose,
        quality: testQuality,
        selection: pending.selection,
        includeCompleted,
        domain: bulkDomain || undefined,
        quantity: pending.quantity,
        codes: pending.selection === 'explicit' ? pending.codes : undefined,
        idempotencyKey: `svg-${pending.purpose}-${Date.now().toString(36)}`.slice(0, 80),
      })
      const batch = created.batch
      if (!batch || typeof batch !== 'object') return
      for (let index = 0; index < pending.quantity; index += 1) {
        await post('/api/admin/prime/foundry/batches', { action: 'run' })
      }
      const codes = Array.isArray(created.preview) ? created.preview.filter((item): item is string => typeof item === 'string') : pending.codes
      const flags = diversityFlags(created)
      setSummary({ kind: pending.purpose, codes, completed: codes.length, failed: 0, prepared: false, message: `Local geometric versions are ready for review. OpenAI was not called.${flags}` })
      return
    }
    if (pending.purpose === 'test' && testReady && testQuality === 'low') {
      const result = await post('/api/admin/prime/foundry/batches', {
        action: 'create',
        mode: 'image',
        purpose: 'test',
        quality: 'low',
        styleNote: testNote,
        selection: 'explicit',
        includeCompleted,
        quantity: 3,
        codes: pending.codes,
        spendConfirmed: true,
        idempotencyKey: `image-test-${pending.codes.join('-')}-${Date.now().toString(36)}`.slice(0, 80),
      })
      const codes = Array.isArray(result.preview) ? result.preview.filter((item): item is string => typeof item === 'string') : pending.codes
      if (typeof result.error === 'string' || !result.batch) {
        setSummary({ kind: 'test', codes, completed: 0, failed: 0, prepared: true, message: typeof result.error === 'string' ? result.error : 'No images were created.' })
        return
      }
      let completed = 0
      let failed = 0
      for (let index = 0; index < 3; index += 1) {
        setNotice(`Generating image ${index + 1} of 3. This can take a minute. Nothing is published yet.`)
        const step = await request('/api/admin/prime/foundry/batches', { action: 'run' }, 180_000)
        setNotice(foundryNotice(step))
        const item = step.item
        const batch = item && typeof item === 'object' && 'batch' in item ? (item as { batch?: { items?: Array<{ status?: string }> } }).batch : null
        const items = batch?.items ?? []
        completed = items.filter((entry) => entry.status === 'completed').length
        failed = items.filter((entry) => entry.status === 'failed').length
      }
      await load()
      setReviewCodes(codes)
      setTab('Review')
      setSummary({
        kind: 'test',
        codes,
        completed,
        failed,
        prepared: false,
        message: failed ? 'Open Review to see the images that were created. A failed transparency check cannot be published.' : 'Three images are ready for review. Nothing was published.',
      })
      return
    }
    const result = await post('/api/admin/prime/foundry/batches', {
      action: 'create',
      mode: 'image',
      purpose: pending.purpose,
      quality: testQuality,
      styleNote: testNote,
      selection: pending.selection,
      includeCompleted,
      domain: bulkDomain || undefined,
      quantity: pending.quantity,
      codes: pending.selection === 'explicit' ? pending.codes : undefined,
      spendConfirmed: true,
      idempotencyKey: `image-${pending.purpose}-${pending.codes.join('-') || pending.quantity}-${Date.now().toString(36)}`.slice(0, 80),
    })
    const codes = Array.isArray(result.preview) ? result.preview.filter((item): item is string => typeof item === 'string') : pending.codes
    const prepared = typeof result.error === 'string'
    setSummary({
      kind: pending.purpose,
      codes,
      completed: prepared ? 0 : codes.length,
      failed: 0,
      prepared,
      message: prepared ? String(result.error) : 'Generation finished.',
    })
    } finally {
      setBusy(false)
    }
  }

  const gallery = sigils
    .filter((sigil) => (tab === 'Published' ? sigil.status === 'published' : reviewCodes ? reviewCodes.includes(sigil.publicCode) : sigil.status !== 'published'))
    .filter((sigil) => tab !== 'Published' || !publishedDomain || sigil.domain === publishedDomain)
    .filter((sigil) => {
      const applied = currentAsset(sigil)?.codesApplied === true
      if (codeFilter === 'applied') return applied
      if (codeFilter === 'open') return sigil.versions.length > 0 && !applied
      return true
    })
    .sort((left, right) => {
      if (codeSort === 'code') return left.publicCode.localeCompare(right.publicCode)
      if (codeSort === 'domain') return left.domain.localeCompare(right.domain) || left.name.localeCompare(right.name)
      if (codeSort === 'status') return left.status.localeCompare(right.status)
      if (codeSort === 'codes') return Number(currentAsset(right)?.codesApplied === true) - Number(currentAsset(left)?.codesApplied === true)
      if (codeSort === 'date') return String(currentAsset(right)?.createdAt ?? '').localeCompare(String(currentAsset(left)?.createdAt ?? ''))
      return left.name.localeCompare(right.name)
    })

  return (
    <section className="space-y-4 text-white" data-testid="prime-foundry">
      <header>
        <p className="text-xs uppercase tracking-[0.28em] text-violet-200/70">Prime</p>
        <h1 className="mt-2 text-3xl font-semibold">Sigil Foundry</h1>
        <p className="mt-2 max-w-3xl text-sm text-white/70">{notice}</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button className={`rounded-full px-3 py-1 text-xs uppercase tracking-[0.14em] ${tab === item ? 'bg-white text-black' : 'bg-white/10'}`} key={item} onClick={() => setTab(item)} type="button">
            {item}
          </button>
        ))}
      </div>

      {tab === 'V2' ? <FoundryV2Panel /> : null}
      {tab === 'V3' ? <FoundryV3Panel /> : null}

      {tab === 'Catalog' ? (
        <div className="space-y-3" data-testid="foundry-catalog">
          <div className="flex flex-wrap gap-2">
            <select className="rounded-xl bg-white/10 px-3 py-2 text-sm" onChange={(event) => {
              const next = event.target.value
              setDomain(next)
              setCategory((current) => concepts.some((entry) => (!next || entry.domain === next) && entry.category === current) ? current : '')
            }} value={domain}>
              <option value="">All domains</option>
              {['physical', 'emotional', 'mental', 'causal'].map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <select className="rounded-xl bg-white/10 px-3 py-2 text-sm" onChange={(event) => setCategory(event.target.value)} value={category}>
              <option value="">All subcategories</option>
              {categories.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
            <input className="rounded-xl bg-white/10 px-3 py-2 text-sm" onChange={(event) => setQuery(event.target.value)} placeholder="Search concepts" value={query} />
          </div>
          <p className="text-sm text-white/60">{concepts.length} concepts are approved for generation. Artwork stays in review until it is approved and published.</p>
          {visible.length === 0 ? <p className="text-sm text-white/60">No concepts match this filter.</p> : null}
          <div className="grid gap-2">
            {visible.slice(0, 40).map((entry) => (
              <article className="rounded-2xl border border-white/10 p-3 text-sm" key={entry.publicCode}>
                <p className="font-medium">{entry.name}</p>
                <p className="text-xs text-white/50">{entry.publicCode} · {entry.domain} · {entry.category}</p>
                <p className="mt-1 text-white/75">{entry.definition}</p>
                {entry.primaryMotif ? <p className="mt-1 text-white/60">{entry.primaryFamily ?? 'unplanned'} · {entry.primaryMotif}</p> : null}
                {entry.overlapNote ? <p className="mt-1 text-xs text-amber-100/80">{entry.overlapNote}</p> : null}
                {entry.stagedDescription ? <p className="mt-1 text-xs text-violet-100/80">Staged refinement, not applied: {entry.stagedDescription}</p> : null}
                <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/50">Artwork {entry.artworkStatus}{entry.versionCount ? ` · ${entry.versionCount} version${entry.versionCount === 1 ? '' : 's'}` : ''}</p>
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'Generate' ? (
        <div className="mx-auto max-w-3xl space-y-4" data-testid="foundry-generate">
          <section className="rounded-3xl border border-white/15 p-4" data-testid="foundry-progress">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-sm font-medium uppercase tracking-[0.16em] text-white/70">Sigil Generation Progress</h2>
              <p className="text-sm">{progress.completed} of {progress.total} completed — {progress.remaining} remaining</p>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div className="h-full rounded-full bg-white" style={{ width: `${progress.total ? Math.min(100, (progress.completed / progress.total) * 100) : 0}%` }} />
            </div>
            <p className="mt-3 text-sm text-white/70">Codes Applied: {sigils.filter((sigil) => currentAsset(sigil)?.codesApplied).length} / {sigils.filter((sigil) => sigil.versions.length > 0).length} current sigils</p>
          </section>
          <section className="space-y-3 rounded-3xl border border-white/15 p-4" data-testid="foundry-test-generator">
            <h2 className="text-xl font-semibold">3-Sigil Test Generator</h2>
            <p className="text-sm text-white/70">Generate three concept images, then review them before anything is published.</p>
            <input className="w-full max-w-md rounded-xl bg-white/10 px-3 py-2 text-sm" onChange={(event) => setTestQuery(event.target.value)} placeholder="Search concepts by name, ID, or domain" value={testQuery} />
            <div className="grid gap-3 lg:grid-cols-3">
              {testCodes.map((code, index) => {
                const chosen = concepts.find((entry) => entry.publicCode === code)
                const options = concepts.filter((entry) => {
                  const text = `${entry.name} ${entry.publicCode} ${entry.domain} ${entry.category} ${entry.conceptStatus} ${entry.artworkStatus}`.toLowerCase()
                  const taken = testCodes.some((item, slot) => slot !== index && item === entry.publicCode)
                  return !taken && (entry.publicCode === code || text.includes(testQuery.toLowerCase()))
                }).slice(0, 30)
                const listed = chosen && !options.some((entry) => entry.publicCode === code) ? [chosen, ...options] : options
                return (
                  <label className="block text-sm" key={code || index}>
                    <span className="mb-1 block text-xs text-white/50">Concept {index + 1}</span>
                    <select
                      className="w-full rounded-xl bg-white/10 px-3 py-2"
                      onChange={(event) => setTestCodes((current) => current.map((item, slot) => slot === index ? event.target.value : item))}
                      value={code}
                    >
                      {listed.map((entry) => (
                        <option key={entry.publicCode} value={entry.publicCode}>{entry.name}</option>
                      ))}
                    </select>
                    {chosen?.conceptStatus === 'draft' ? <span className="mt-1 block text-xs text-amber-100">Draft concept</span> : null}
                  </label>
                )
              })}
            </div>
            <p className="text-sm text-white/80">1024 × 1024 · {qualityLabel} · Transparent</p>
            <p className="text-sm text-white/60" data-testid="foundry-test-cost">{costLine(settings, 3)}</p>
            {!modelReady ? <p className="text-sm text-amber-100">GPT Image 2 is not available. Live generation stays closed.</p> : null}
            <button className="w-full rounded-full bg-white px-4 py-2 text-sm text-black disabled:opacity-40 sm:w-auto" data-testid="foundry-test-prepare" disabled={!settings || !modelReady || busy || new Set(testCodes).size !== 3 || (testReady && testQuality !== 'low')} onClick={() => setConfirm({ mode: 'image', purpose: 'test', quantity: 3, codes: testCodes, selection: 'explicit', title: testAction })} type="button">{busy ? 'Generating…' : testAction}</button>
            {testReady && testQuality !== 'low' ? <p className="text-sm text-white/60">The three-sigil test runs at low quality. Set the quality override back to low.</p> : null}
            {summary?.kind === 'test' ? <ResultSummary concepts={concepts} onReview={(codes) => { setReviewCodes(codes); setTab('Review') }} sigils={sigils} summary={summary} /> : null}
          </section>
          <section className="space-y-3 rounded-3xl border border-white/15 p-4" data-testid="foundry-bulk-generator">
            <h2 className="text-xl font-semibold">Bulk Sigil Generator</h2>
            <p className="text-sm text-white/70">Prepare the next concepts that still need approved artwork. Maximum 50. This does not start a paid batch.</p>
            <div className="flex flex-wrap items-center gap-2">
              {[10, 25, 50].map((count) => (
                <button className={`rounded-full px-4 py-2 text-sm ${quantity === count ? 'bg-white text-black' : 'bg-white/10'}`} key={count} onClick={() => setQuantity(count)} type="button">{count}</button>
              ))}
              <input className="w-20 rounded-xl bg-white/10 px-3 py-2 text-sm" data-testid="foundry-quantity" max={50} min={1} onChange={(event) => setQuantity(Math.min(50, Math.max(1, Number(event.target.value) || 1)))} type="number" value={quantity} />
              <select className="rounded-xl bg-white/10 px-3 py-2 text-sm" onChange={(event) => setBulkDomain(event.target.value)} value={bulkDomain}>
                <option value="">All domains</option>
                {['physical', 'emotional', 'mental', 'causal'].map((item) => <option key={item}>{item}</option>)}
              </select>
            </div>
            <p className="text-sm text-white/80">1024 × 1024 · {qualityLabel} · Transparent</p>
            <p className="text-sm text-white/60">{costLine(settings, bulkPick.length || quantity)}</p>
            <button className="text-sm text-white/70 underline" onClick={() => setShowSelected((current) => !current)} type="button">{showSelected ? 'Hide selected concepts' : 'View selected concepts'}</button>
            {showSelected ? <ul className="max-h-36 space-y-1 overflow-auto text-sm text-white/75">{bulkPick.map((entry) => <li key={entry.publicCode}>{entry.name}</li>)}</ul> : null}
            {!modelReady ? <p className="text-sm text-amber-100">GPT Image 2 is not available. Live generation stays closed.</p> : null}
            <button className="w-full rounded-full bg-white px-4 py-2 text-sm text-black disabled:opacity-40 sm:w-auto" data-testid="foundry-batch-prepare" disabled={!modelReady || bulkPick.length !== quantity} onClick={() => setConfirm({ mode: 'image', purpose: 'bulk', quantity, codes: bulkPick.map((entry) => entry.publicCode), selection: 'remaining', title: bulkAction })} type="button">{bulkAction}</button>
            {summary?.kind === 'bulk' ? <ResultSummary concepts={concepts} onReview={(codes) => { setReviewCodes(codes); setTab('Review') }} sigils={sigils} summary={summary} /> : null}
          </section>
          <section className="space-y-3 rounded-3xl border border-white/15 p-4" data-testid="foundry-generate-all">
            <h2 className="text-xl font-semibold">Generate All Remaining Sigils</h2>
            <p className="text-sm text-white/70">Generate unique Assumption Sigils for every concept that still requires artwork.</p>
            <p className="text-sm">{progress.remaining} concepts still need artwork.</p>
            <div className="flex flex-wrap gap-2">
              <button className={`rounded-full px-4 py-2 text-sm ${generateMode === 'svg' ? 'bg-white text-black' : 'bg-white/10'}`} onClick={() => setGenerateMode('svg')} type="button">Local SVG Generation — No API Cost</button>
              <button className={`rounded-full px-4 py-2 text-sm ${generateMode === 'image' ? 'bg-white text-black' : 'bg-white/10'}`} onClick={() => setGenerateMode('image')} type="button">OpenAI Image Generation — Paid</button>
            </div>
            <button
              className="w-full rounded-full bg-white px-4 py-2 text-sm text-black disabled:opacity-40 sm:w-auto"
              data-testid="foundry-generate-all-button"
              disabled={busy || (generateMode === 'svg' && settings?.localGenerateAllReady !== true)}
              onClick={() => {
                void (async () => {
                  const token = await getToken()
                  const result = await apiRequest<{ preview: Record<string, unknown> }>('/api/admin/prime/foundry/generate-all', { method: 'GET' }, token)
                  setAllConfirm({ mode: generateMode, preview: result.preview })
                })().catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Generate All preview did not load.'))
              }}
              type="button"
            >Generate All</button>
            <p className="text-xs text-white/60">Local SVG is the production method. OpenAI image generation stays optional and paid. Certification jobs live under Settings.</p>
            {generateMode === 'svg' && settings?.localGenerateAllReady !== true ? <p className="text-sm text-amber-100">{String(settings?.localGenerateAllReason ?? 'Local Generate All stays closed until the six-sigil diversity proof passes.')}</p> : null}
            {allJob ? (
              <div className="space-y-2 text-sm" data-testid="foundry-generate-all-progress">
                <p className="font-medium">Generating Assumption Sigils</p>
                <p>{String((allJob.usage as { processed?: number } | undefined)?.processed ?? 0)} / {String((allJob.usage as { toGenerate?: number } | undefined)?.toGenerate ?? 0)} processed</p>
                <p>Successfully generated: {String((allJob.usage as { generated?: number } | undefined)?.generated ?? 0)} · Failed: {String((allJob.usage as { failed?: number } | undefined)?.failed ?? 0)} · Awaiting review: {String((allJob.usage as { awaitingReview?: number } | undefined)?.awaitingReview ?? 0)}</p>
                <p className="text-white/60">Source: {allJob.mode === 'image' ? 'OpenAI image' : 'local SVG'} · status {String(allJob.status)} · scope {String((allJob.usage as { scope?: string } | undefined)?.scope ?? 'catalog')}</p>
                <div className="flex flex-wrap gap-2">
                  <button className="rounded-full bg-white/10 px-3 py-1 disabled:opacity-40" disabled={jobStatus !== 'pending' && jobStatus !== 'running'} onClick={() => void post('/api/admin/prime/foundry/generate-all', { action: 'pause' })} title={jobStatus === 'pending' || jobStatus === 'running' ? 'Stop scheduling new items' : 'Pause is available while a job is running'} type="button">Pause</button>
                  <button className="rounded-full bg-white/10 px-3 py-1 disabled:opacity-40" disabled={jobStatus !== 'paused'} onClick={() => void post('/api/admin/prime/foundry/generate-all', { action: 'resume' })} title={jobStatus === 'paused' ? 'Continue the remaining items' : 'Resume is available after Pause'} type="button">Resume</button>
                  <button className="rounded-full bg-white/10 px-3 py-1" onClick={() => setTab('Jobs')} type="button">View Jobs</button>
                  <button className="rounded-full bg-white/10 px-3 py-1 disabled:opacity-40" disabled={failedCount < 1} onClick={() => setAllConfirm({ mode: allJob.mode === 'image' ? 'image' : 'svg', preview: { ...(typeof allJob.usage === 'object' && allJob.usage ? allJob.usage as Record<string, unknown> : {}), retry: true, failed: failedCount, scope: (allJob.usage as { scope?: string } | undefined)?.scope } })} title={failedCount > 0 ? 'Retry only the failed items' : 'Retry Failed is available after a failed item'} type="button">Retry Failed</button>
                  <button className="rounded-full bg-white/10 px-3 py-1 disabled:opacity-40" disabled={!['pending', 'running', 'paused'].includes(jobStatus)} onClick={() => void post('/api/admin/prime/foundry/generate-all', { action: 'cancel' })} title="Cancel queued items and keep artwork already stored" type="button">Cancel Remaining</button>
                </div>
              </div>
            ) : null}
          </section>
          <details className="rounded-3xl border border-white/10 p-4 text-sm" data-testid="foundry-advanced">
            <summary className="cursor-pointer font-medium">Advanced Settings</summary>
            <div className="mt-3 space-y-3">
              <p>Image model: GPT Image 2. {String(settings?.imageModelNote ?? '')}</p>
              <label className="block">Quality override
                <select className="mt-1 w-full rounded-xl bg-white/10 px-3 py-2" onChange={(event) => setTestQuality(event.target.value as 'low' | 'medium' | 'high')} value={testQuality}>
                  <option value="low">Low · default</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </label>
              <p>Resolution: 1024 × 1024. Other sizes are not offered.</p>
              <label className="block">Shared artistic style
                <textarea className="mt-1 w-full rounded-2xl bg-white/10 p-3" onChange={(event) => setTestStyle(event.target.value)} value={testStyle} />
              </label>
              <p className="text-white/60">Each image still uses its own concept geometry. This note is added. It does not replace the concept brief.</p>
              <label className="block">Administrator style instructions
                <textarea className="mt-1 w-full rounded-2xl bg-white/10 p-3" onChange={(event) => setTestNote(event.target.value)} value={testNote} />
              </label>
              <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                const unit = String(data.get('unit') ?? '')
                const daily = String(data.get('daily') ?? '')
                void post('/api/admin/prime/foundry/settings', {
                  stylePrompt: testStyle,
                  concurrency: Number(settings?.concurrency ?? 1),
                  unitCostAssumptionUsd: unit ? Number(unit) : null,
                  dailySpendLimitUsd: daily ? Number(daily) : null,
                })
              }}>
                <label>Unit cost assumption
                  <input className="mt-1 block w-28 rounded-xl bg-white/10 px-3 py-2" name="unit" placeholder="unset" />
                </label>
                <label>Daily spending limit
                  <input className="mt-1 block w-28 rounded-xl bg-white/10 px-3 py-2" name="daily" placeholder="unset" />
                </label>
                <button className="rounded-full bg-white/10 px-4 py-2" type="submit">Save limits</button>
              </form>
              <p className="text-white/60">Current limit: {settings?.dailySpendLimitUsd == null ? 'not set' : String(settings.dailySpendLimitUsd)}. {estimateNote(settings)}</p>
              <label className="flex items-center gap-2">
                <input checked={includeCompleted} onChange={(event) => setIncludeCompleted(event.target.checked)} type="checkbox" />
                Include completed concepts when choosing a bulk batch.
              </label>
              <div className="flex flex-wrap gap-2">
                <button className="rounded-full bg-white/10 px-4 py-2" onClick={() => setConfirm({ mode: 'svg', purpose: 'test', quantity: 3, codes: testCodes, selection: 'explicit', title: 'Create 3 local versions' })} type="button">Create 3 local versions</button>
                <button className="rounded-full bg-white/10 px-4 py-2" disabled={bulkPick.length !== quantity} onClick={() => setConfirm({ mode: 'svg', purpose: 'bulk', quantity, codes: bulkPick.map((entry) => entry.publicCode), selection: 'remaining', title: 'Create local batch' })} type="button">Create local batch</button>
              </div>
              <p className="text-white/60">Local versions are geometric masters. They do not call OpenAI.</p>
            </div>
          </details>
        </div>
      ) : null}

      {tab === 'Jobs' ? (
        <JobList onPost={post} />
      ) : null}

      {tab === 'Review' || tab === 'Published' ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" data-testid="foundry-review">
          {tab === 'Review' ? (
            <div className="sm:col-span-2 xl:col-span-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => setReviewCodes(['P-BREATH-001', 'E-RADIANCE-001', 'C-HARMONY-001'])} type="button">Compare test sigils</button>
            </div>
          ) : null}
          {tab === 'Review' && reviewCodes && reviewCodes.length > 1 && reviewCodes.length <= 3 ? (
            <div className="sm:col-span-2 xl:col-span-3 rounded-3xl border border-white/10 p-3" data-testid="foundry-compare">
              <p className="text-sm">Same-scale comparison</p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {reviewCodes.map((code) => {
                  const concept = concepts.find((entry) => entry.publicCode === code)
                  const sigil = sigils.find((entry) => entry.publicCode === code)
                  return (
                    <div key={code}>
                      <div className="flex h-28 items-center justify-center rounded-2xl bg-[length:12px_12px] bg-[linear-gradient(45deg,#222_25%,transparent_25%),linear-gradient(-45deg,#222_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222_75%),linear-gradient(-45deg,transparent_75%,#222_75%)]">
                        {sigil ? <img alt="" className="h-24 w-24" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sigil.svg)}`} /> : <span className="px-2 text-center text-xs text-white/50">No artwork yet</span>}
                      </div>
                      <p className="mt-1 truncate text-sm">{concept?.name ?? code}</p>
                      <p className="text-xs text-white/50">{concept?.primaryFamily} · {concept?.primaryMotif}</p>
                      <p className="text-[10px] uppercase tracking-[0.12em] text-white/40">{sigil ? `Current version ${sigil.versionCount}` : 'Not generated'}</p>
                    </div>
                  )
                })}
              </div>
            </div>
          ) : null}
          {tab === 'Review' && reviewCodes ? (
            <div className="sm:col-span-2 xl:col-span-3 flex items-center justify-between gap-3 text-sm">
              <p>{reviewCodes.join(',') === 'P-BREATH-001,E-RADIANCE-001,C-HARMONY-001' ? 'Comparing the three test concepts. Existing artwork stays in place.' : `Showing ${reviewCodes.length} concepts from the latest generation.`}</p>
              <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => setReviewCodes(null)} type="button">Show all review artwork</button>
            </div>
          ) : null}
          <div className="sm:col-span-2 xl:col-span-3 flex flex-wrap items-center gap-2 text-xs">
            {tab === 'Published' ? (
              <div className="w-full space-y-2" data-testid="foundry-coding-progress">
                {(['', 'physical', 'emotional', 'mental', 'causal'] as const).map((domain) => {
                  const rows = sigils.filter((sigil) => sigil.status === 'published' && (!domain || sigil.domain === domain))
                  const applied = rows.filter((sigil) => currentAsset(sigil)?.codesApplied === true).length
                  const label = domain || 'All'
                  return (
                    <p key={label}>{label}: {applied} codes applied, {rows.length - applied} not applied, {rows.length === 0 ? 0 : Math.round((applied / rows.length) * 100)}% of {rows.length}</p>
                  )
                })}
              </div>
            ) : null}
            {tab === 'Published' ? (['', 'physical', 'emotional', 'mental', 'causal'] as const).map((domain) => (
              <button className={`rounded-full px-3 py-1 ${publishedDomain === domain ? 'bg-white text-black' : 'bg-white/10'}`} data-testid={`foundry-domain-${domain || 'all'}`} key={domain || 'all'} onClick={() => setPublishedDomain(domain)} type="button">{domain || 'All domains'}</button>
            )) : null}
            {(['all', 'applied', 'open'] as const).map((item) => (
              <button className={`rounded-full px-3 py-1 ${codeFilter === item ? 'bg-white text-black' : 'bg-white/10'}`} key={item} onClick={() => setCodeFilter(item)} type="button">{item === 'all' ? 'All' : item === 'applied' ? 'Codes Applied' : 'Codes Not Applied'}</button>
            ))}
            <label>Sort
              <select className="ml-2 rounded-lg bg-white/10 px-2 py-1" onChange={(event) => setCodeSort(event.target.value as typeof codeSort)} value={codeSort}>
                <option value="name">Concept name</option>
                <option value="code">Canonical code</option>
                <option value="domain">Domain</option>
                <option value="status">Artwork status</option>
                <option value="codes">Codes Applied status</option>
                <option value="date">Date generated</option>
              </select>
            </label>
          </div>
          {gallery.map((sigil) => (
            <article className="rounded-3xl border border-white/10 p-3" data-testid={tab === 'Published' ? `foundry-published-${sigil.publicCode}` : undefined} key={sigil.publicCode}>
              {tab === 'Published' ? (
                <div className="flex h-40 items-center justify-center rounded-2xl bg-[#070b10]">
                  <img alt="" className="h-36 w-36" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(currentAsset(sigil)?.svg || sigil.svg)}`} />
                </div>
              ) : (
              <div className="grid grid-cols-3 gap-1">
                {(['dark', 'light', 'checker'] as const).map((item) => (
                  <button className={`rounded-xl p-2 ${item === 'dark' ? 'bg-[#070b10]' : item === 'light' ? 'bg-white' : 'bg-[length:12px_12px] bg-[linear-gradient(45deg,#222_25%,transparent_25%),linear-gradient(-45deg,#222_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#222_75%),linear-gradient(-45deg,transparent_75%,#222_75%)]'}`} key={item} onClick={() => { setBackground(item); setPreview(sigil); setPreviewVersion(sigil.versions.at(-1)?.version ?? null) }} type="button">
                    <img alt="" className="mx-auto h-16 w-16" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sigil.svg)}`} />
                  </button>
                ))}
              </div>
              )}
              <h2 className="mt-2 text-lg">{sigil.name}</h2>
              <div className="mt-1 flex flex-wrap gap-1 text-[10px] uppercase tracking-[0.12em]">
                <span className="rounded-full bg-white/10 px-2 py-1">{sigil.versions.length > 0 ? 'Artwork generated' : 'No artwork'}</span>
                <span className="rounded-full bg-white/10 px-2 py-1">{sigil.status === 'approved' || sigil.status === 'published' ? sigil.status : 'Needs review'}</span>
                {(reviewAsset(sigil)?.design?.similarityWarnings?.length ?? 0) > 0 && reviewAsset(sigil)?.design?.similarityReviewed !== true ? <span className="rounded-full bg-amber-200/20 px-2 py-1 text-amber-100">Similarity warning</span> : null}
                <span className="rounded-full bg-white/10 px-2 py-1">{currentAsset(sigil)?.codesApplied ? 'Codes Applied' : 'Codes open'}</span>
              </div>
              <p className="text-xs text-white/50">{sigil.publicCode} · {sigil.domain} · {sigil.category}</p>
              <p className="mt-1 text-sm text-white/75">{sigil.description}</p>
              <p className="mt-1 text-xs text-white/50">{sigil.primaryKeywords.join(', ')}</p>
              <p className="mt-1 text-xs uppercase tracking-[0.14em] text-white/50">v{currentAsset(sigil)?.version ?? sigil.versionCount} · {sigil.status} · {currentAsset(sigil)?.generationSource === 'local_svg' ? 'current artwork' : currentAsset(sigil)?.design?.primaryFamily ?? 'legacy geometry'}{currentAsset(sigil)?.design?.secondaryFamily ? ` / ${currentAsset(sigil)?.design?.secondaryFamily}` : ''}</p>
              {tab === 'Published' ? (
                <button className="mt-2 min-h-11 rounded-full bg-white/10 px-3 text-xs" onClick={() => { setBackground('dark'); setPreview(sigil); setPreviewVersion(currentAsset(sigil)?.version ?? null) }} type="button">Inspect artwork</button>
              ) : null}
              {currentAsset(sigil) ? (
                <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input
                    checked={currentAsset(sigil)?.codesApplied === true}
                    className="h-5 w-5 cursor-pointer"
                    data-testid={`foundry-codes-${sigil.publicCode}`}
                    disabled={savingVersion === `${sigil.publicCode}:${currentAsset(sigil)?.version}`}
                    onChange={(event) => {
                      const version = currentAsset(sigil)?.version
                      const checked = event.target.checked
                      const key = `${sigil.publicCode}:${version}`
                      if (!version || savingVersion === key) return
                      const previous = currentAsset(sigil)?.codesApplied === true
                      setSavingVersion(key)
                      rememberCodes(sigil.publicCode, version, checked)
                      void request('/api/admin/prime/foundry/codes-applied', { publicCode: sigil.publicCode, version, codesApplied: checked })
                        .then((result) => {
                          if (typeof result.error === 'string') throw new Error(result.error)
                          if (result.codesApplied !== true && result.codesApplied !== false) throw new Error('Codes Applied did not save.')
                          setNotice(foundryNotice(result))
                        })
                        .catch((error: unknown) => {
                          rememberCodes(sigil.publicCode, version, previous)
                          setNotice(error instanceof Error ? error.message : 'Codes Applied could not be saved.')
                        })
                        .finally(() => setSavingVersion((current) => current === key ? null : current))
                    }}
                    type="checkbox"
                  />
                  Codes Applied
                </label>
              ) : <p className="mt-2 text-xs text-white/40">Codes Applied is unavailable until artwork exists.</p>}
              {tab === 'Review' ? (
                <>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className={`${HIT} bg-white/10`} onClick={() => { setPreview(sigil); setPreviewVersion(sigil.versions.at(-1)?.version ?? null); setCompareVersion(sigil.versions.at(-2)?.version ?? sigil.versions.at(-1)?.version ?? null); setEditOpen(false) }} type="button">View full size</button>
                    <button className={`${HIT} bg-white/15`} data-testid="foundry-edit-design" onClick={() => { setPreview(sigil); setPreviewVersion(sigil.versions.at(-1)?.version ?? null); setEditOpen(true); setEditPreview('') }} type="button">Edit Design</button>
                    <button className={`${HIT} bg-white/15`} onClick={() => setConfirm({ mode: 'svg', purpose: 'bulk', quantity: 1, codes: [sigil.publicCode], selection: 'explicit', title: `Regenerate ${sigil.name}` })} type="button">Regenerate</button>
                    <button className={`${HIT} bg-white/15`} onClick={() => { setPreview(sigil); setPreviewVersion(sigil.versions.at(-1)?.version ?? null); setEditOpen(false) }} type="button">Edit metadata</button>
                    <button className={`${HIT} bg-white/15`} onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'approved' })} type="button">Approve</button>
                    <button className={`${HIT} bg-white/10`} onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'rejected' })} type="button">Reject</button>
                    <button className={`${HIT} bg-white text-black`} data-testid="foundry-publish" onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'published' })} type="button">Publish</button>
                    {(reviewAsset(sigil)?.design?.similarityWarnings?.length ?? 0) > 0 ? <button className={`${HIT} bg-amber-100 text-black`} onClick={() => { const version = reviewAsset(sigil)?.version; if (version) void post('/api/admin/prime/foundry/similarity-reviewed', { publicCode: sigil.publicCode, version }) }} type="button">Mark similarity reviewed</button> : null}
                  </div>
                  <div className="mt-3 space-y-1 text-xs">
                    {['Symbolic accuracy', 'Artistic consistency', 'Visual distinctiveness', 'Transparency', 'Small-size readability', 'Metadata quality'].map((criterion) => (
                      <label className="flex items-center justify-between gap-2" key={criterion}>
                        {criterion}
                        <select className="rounded-lg bg-white/10 px-2 py-1" onChange={(event) => {
                          const value = event.target.value
                          setGrades((current) => ({ ...current, [sigil.publicCode]: { ...current[sigil.publicCode], [criterion]: value } }))
                          void post('/api/admin/prime/foundry/review-notes', { publicCode: sigil.publicCode, criterion, value })
                        }} value={grades[sigil.publicCode]?.[criterion] ?? ''}>
                          <option value="">Unset</option>
                          <option value="pass">Pass</option>
                          <option value="needs">Needs improvement</option>
                          <option value="fail">Fail</option>
                        </select>
                      </label>
                    ))}
                  </div>
                </>
              ) : null}
            </article>
          ))}
          <div className="sm:col-span-2 xl:col-span-3 flex gap-2">
            {(['checker', 'dark', 'light'] as const).map((item) => (
              <button className="rounded-full bg-white/10 px-3 py-1 text-xs" key={item} onClick={() => setBackground(item)} type="button">{item}</button>
            ))}
          </div>
          {preview ? (
            <form
              key={preview.publicCode}
              className="sm:col-span-2 xl:col-span-3 space-y-2 rounded-3xl border border-white/10 p-4"
              onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                void post('/api/admin/prime/foundry/metadata', {
                  publicCode: preview.publicCode,
                  description: String(data.get('description') ?? ''),
                  assumptionStatement: String(data.get('assumption') ?? ''),
                  primaryKeywords: String(data.get('keywords') ?? '').split(',').map((item) => item.trim()).filter(Boolean),
                })
              }}
            >
              <h2 className="text-lg">{preview.name} versions</h2>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  checked={preview.versions.find((version) => version.version === previewVersion)?.codesApplied === true}
                  className="h-5 w-5 cursor-pointer"
                  disabled={savingVersion === `${preview.publicCode}:${previewVersion}`}
                  onChange={(event) => {
                    const version = previewVersion
                    const checked = event.target.checked
                    if (!version) return
                    const key = `${preview.publicCode}:${version}`
                    if (savingVersion === key) return
                    const previous = preview.versions.find((item) => item.version === version)?.codesApplied === true
                    setSavingVersion(key)
                    rememberCodes(preview.publicCode, version, checked)
                    void request('/api/admin/prime/foundry/codes-applied', { publicCode: preview.publicCode, version, codesApplied: checked })
                      .then((result) => {
                        if (typeof result.error === 'string') throw new Error(result.error)
                        if (result.codesApplied !== true && result.codesApplied !== false) throw new Error('Codes Applied did not save.')
                        setNotice(foundryNotice(result))
                      })
                      .catch((error: unknown) => {
                        rememberCodes(preview.publicCode, version, previous)
                        setNotice(error instanceof Error ? error.message : 'Codes Applied could not be saved.')
                      })
                      .finally(() => setSavingVersion((current) => current === key ? null : current))
                  }}
                  type="checkbox"
                />
                Codes Applied
              </label>
              <div className="flex flex-wrap gap-3">
                <label className="block text-sm">Version
                  <select className="mt-1 min-h-11 rounded-xl bg-white/10 px-3 py-2" onChange={(event) => setPreviewVersion(Number(event.target.value))} value={previewVersion ?? preview.versions.at(-1)?.version ?? ''}>
                    {preview.versions.map((version) => (
                      <option key={version.version} value={version.version}>v{version.version}{version.codesApplied ? ' · codes applied' : ''}</option>
                    ))}
                  </select>
                </label>
                <label className="block text-sm">Compare with
                  <select className="mt-1 min-h-11 rounded-xl bg-white/10 px-3 py-2" onChange={(event) => setCompareVersion(Number(event.target.value))} value={compareVersion ?? preview.versions[0]?.version ?? ''}>
                    {preview.versions.map((version) => (
                      <option key={version.version} value={version.version}>v{version.version}</option>
                    ))}
                  </select>
                </label>
              </div>
              <div className={`flex flex-wrap gap-4 rounded-2xl p-4 ${background === 'light' ? 'bg-white' : 'bg-[#070b10]'}`} data-testid="foundry-version-compare">
                <PrimeSigilFrame amplification={4} label={`v${previewVersion ?? ''} · phone`} svg={preview.versions.find((version) => version.version === previewVersion)?.svg || preview.svg} width={72} />
                <PrimeSigilFrame amplification={4} label={`v${previewVersion ?? ''} · desktop`} svg={preview.versions.find((version) => version.version === previewVersion)?.svg || preview.svg} width={230} />
                <PrimeSigilFrame amplification={4} label={`v${compareVersion ?? ''} compare`} svg={preview.versions.find((version) => version.version === compareVersion)?.svg || preview.svg} width={180} />
              </div>
              <button className={`${HIT} bg-white/15`} onClick={() => { if (previewVersion) void post('/api/admin/prime/foundry/review-focus', { publicCode: preview.publicCode, version: previewVersion }) }} type="button">Restore for review</button>
              {editOpen ? (
                <fieldset className="space-y-2 rounded-2xl border border-white/10 p-3" data-testid="foundry-design-editor">
                  <legend className="px-1 text-sm">Edit Design</legend>
                  <label className="block text-sm">Family
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" name="family" defaultValue={preview.versions.at(-1)?.design?.primaryFamily ?? ''} />
                  </label>
                  <label className="block text-sm">Supporting motif
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" name="secondary" defaultValue={preview.versions.at(-1)?.design?.secondaryFamily ?? ''} />
                  </label>
                  <label className="block text-sm">Subtype
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" name="subtype" defaultValue={preview.versions.at(-1)?.design?.subtype ?? ''} />
                  </label>
                  <label className="block text-sm">Stroke scale
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="1" max="1.6" min="0.75" name="strokeScale" step="0.05" type="number" />
                  </label>
                  <label className="block text-sm">Spacing
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="1" max="1.6" min="0.6" name="spacing" step="0.05" type="number" />
                  </label>
                  <label className="block text-sm">Symmetry
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="0" max="2" min="-2" name="symmetry" step="1" type="number" />
                  </label>
                  <label className="block text-sm">Complexity
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="2" max="3" min="0" name="complexity" step="1" type="number" />
                  </label>
                  <label className="block text-sm">Scale
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="1" max="1.15" min="0.72" name="scale" step="0.01" type="number" />
                  </label>
                  <label className="block text-sm">Margin
                    <input className="mt-1 min-h-11 w-full rounded-xl bg-white/10 px-3" defaultValue="0" max="3" min="0" name="margin" step="1" type="number" />
                  </label>
                  <label className="block text-sm">Concept instruction
                    <textarea className="mt-1 w-full rounded-xl bg-white/10 p-3" name="instruction" />
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button className={`${HIT} bg-white/15`} onClick={(event) => {
                      event.preventDefault()
                      const data = new FormData(event.currentTarget.form ?? undefined)
                      void request('/api/admin/prime/foundry/preview-design', {
                        publicCode: preview.publicCode,
                        primaryFamily: String(data.get('family') ?? ''),
                        secondaryFamily: String(data.get('secondary') ?? ''),
                        subtype: String(data.get('subtype') ?? ''),
                        strokeScale: Number(data.get('strokeScale') ?? 1),
                        spacing: Number(data.get('spacing') ?? 1),
                        symmetry: Number(data.get('symmetry') ?? 0),
                        complexity: Number(data.get('complexity') ?? 2),
                        scale: Number(data.get('scale') ?? 1),
                        margin: Number(data.get('margin') ?? 0),
                        instruction: String(data.get('instruction') ?? ''),
                      }, 60_000).then((result) => {
                        if (typeof result.svg === 'string') setEditPreview(result.svg)
                        else setNotice(typeof result.error === 'string' ? result.error : 'Preview did not return artwork.')
                      })
                    }} type="button">Preview Changes</button>
                    <button className={`${HIT} bg-white text-black`} onClick={(event) => {
                      event.preventDefault()
                      const data = new FormData(event.currentTarget.form ?? undefined)
                      void post('/api/admin/prime/foundry/save-design', {
                        publicCode: preview.publicCode,
                        primaryFamily: String(data.get('family') ?? ''),
                        secondaryFamily: String(data.get('secondary') ?? ''),
                        subtype: String(data.get('subtype') ?? ''),
                        strokeScale: Number(data.get('strokeScale') ?? 1),
                        spacing: Number(data.get('spacing') ?? 1),
                        symmetry: Number(data.get('symmetry') ?? 0),
                        complexity: Number(data.get('complexity') ?? 2),
                        scale: Number(data.get('scale') ?? 1),
                        margin: Number(data.get('margin') ?? 0),
                        instruction: String(data.get('instruction') ?? ''),
                      }, 60_000)
                    }} type="button">Save New Version</button>
                  </div>
                  {editPreview ? <PrimeSigilFrame label="Preview" svg={editPreview} width={180} /> : null}
                </fieldset>
              ) : null}
              <p className="text-xs text-white/50">{preview.versions.map((version) => `v${version.version} ${version.design?.primaryFamily ?? 'legacy'} transparency ${String(version.transparencyOk)}`).join(' · ')}</p>
              <textarea className="w-full rounded-2xl bg-white/10 p-3 text-sm" defaultValue={preview.description} name="description" />
              <input className="w-full rounded-2xl bg-white/10 p-3 text-sm" defaultValue={preview.assumptionStatement} name="assumption" />
              <input className="w-full rounded-2xl bg-white/10 p-3 text-sm" defaultValue={preview.primaryKeywords.join(', ')} name="keywords" />
              <button className="rounded-full bg-white px-4 py-2 text-sm text-black" type="submit">Save metadata</button>
            </form>
          ) : null}
        </div>
      ) : null}

      {tab === 'Search' ? <FoundrySearch /> : null}

      {tab === 'Settings' ? (
        <form
          className="max-w-xl space-y-3 text-sm"
          onSubmit={(event) => {
            event.preventDefault()
            const data = new FormData(event.currentTarget)
            const unit = String(data.get('unit') ?? '')
            const daily = String(data.get('daily') ?? '')
            void post('/api/admin/prime/foundry/settings', {
              stylePrompt: String(data.get('style') ?? ''),
              concurrency: Number(data.get('concurrency') ?? 1),
              unitCostAssumptionUsd: unit ? Number(unit) : null,
              dailySpendLimitUsd: daily ? Number(daily) : null,
            })
          }}
        >
          <label className="block">Shared style prompt
            <textarea className="mt-1 w-full rounded-2xl bg-white/10 p-3" defaultValue={String(settings?.stylePrompt ?? '')} name="style" />
          </label>
          <label className="block">Concurrency
            <input className="mt-1 w-24 rounded-xl bg-white/10 p-2" defaultValue={Number(settings?.concurrency ?? 1)} max={2} min={1} name="concurrency" type="number" />
          </label>
          <label className="block">Unit cost assumption in USD, optional
            <input className="mt-1 w-32 rounded-xl bg-white/10 p-2" name="unit" placeholder="unset" />
          </label>
          <label className="block">Daily spending limit in USD, optional
            <input className="mt-1 w-32 rounded-xl bg-white/10 p-2" name="daily" placeholder="unset" />
          </label>
          <p className="text-white/60">The three-sigil test can call GPT Image 2. Larger batches stay closed. WebP encoding is not bundled. A blank cost is an assumption gap, not a price from OpenAI.</p>
          <button className={`${HIT} bg-white text-black`} type="submit">Save settings</button>
        </form>
      ) : null}
      {tab === 'Settings' ? (
        <section className="mt-6 max-w-xl space-y-3 rounded-3xl border border-white/10 p-4" data-testid="foundry-developer-tests">
          <h2 className="text-lg font-semibold">Developer tests</h2>
          <p className="text-sm text-white/60">These local SVG jobs do not call OpenAI and do not replace published artwork.</p>
          <button
            className={`${HIT} bg-white/15 disabled:opacity-40`}
            data-testid="foundry-certification-12"
            disabled={busy || jobActive || settings?.localGenerateAllReady !== true || Boolean(samples?.certification.error)}
            onClick={() => setAllConfirm({
              mode: 'svg',
              preview: {
                scope: 'certification',
                total: progress.total,
                completed: progress.completed,
                remaining: progress.remaining,
                reserved: 0,
                toGenerate: samples?.certification.concepts.length ?? 12,
                batches: 1,
                names: samples?.certification.concepts.map((entry) => `${entry.name} · ${entry.domain} · ${entry.primaryFamily}/${entry.secondaryFamily}`) ?? [],
              },
            })}
            type="button"
          >Generate 12 local test</button>
          <button
            className={`${HIT} bg-white/10 disabled:opacity-40`}
            data-testid="foundry-cancel-test"
            disabled={busy || jobActive || settings?.localGenerateAllReady !== true || Boolean(samples?.cancelTest.error)}
            onClick={() => setAllConfirm({
              mode: 'svg',
              preview: {
                scope: 'cancel-test',
                total: progress.total,
                completed: progress.completed,
                remaining: progress.remaining,
                reserved: 0,
                toGenerate: samples?.cancelTest.concepts.length ?? 4,
                batches: 1,
                names: samples?.cancelTest.concepts.map((entry) => entry.name) ?? [],
              },
            })}
            type="button"
          >Generate 4 cancel test</button>
        </section>
      ) : null}
      {allConfirm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog">
          <div className="max-h-[85vh] w-full max-w-md space-y-2 overflow-auto rounded-3xl border border-white/15 bg-[#10141a] p-4 text-sm">
            <h2 className="text-lg font-semibold">{allConfirm.preview.retry ? 'Retry failed sigils?' : allConfirm.preview.scope === 'certification' ? 'Generate 12 local test sigils?' : allConfirm.preview.scope === 'cancel-test' ? 'Generate the disposable cancel test?' : 'Generate All Remaining Sigils?'}</h2>
            <p>Total concepts: {String(allConfirm.preview.total ?? progress.total)}</p>
            <p>Completed: {String(allConfirm.preview.completed ?? progress.completed)}</p>
            <p>Remaining: {String(allConfirm.preview.remaining ?? progress.remaining)}</p>
            <p>Reserved: {String(allConfirm.preview.reserved ?? 0)}</p>
            {allConfirm.preview.counts && typeof allConfirm.preview.counts === 'object' ? (
              <ul className="space-y-1 text-white/75" data-testid="foundry-eligibility-counts">
                {Object.entries(allConfirm.preview.counts as Record<string, number>).map(([key, value]) => (
                  <li key={key}>{key}: {value}</li>
                ))}
              </ul>
            ) : null}
            <p>To generate: {String(allConfirm.preview.retry ? allConfirm.preview.failed ?? 0 : allConfirm.preview.toGenerate ?? 0)}</p>
            <p>Batches: {String(allConfirm.preview.batches ?? 0)}, maximum 50 per batch</p>
            <p>{allConfirm.mode === 'svg' ? 'Local SVG generation. No OpenAI charge.' : `OpenAI · ${String(allConfirm.preview.model ?? 'gpt-image-2')} · 1024 × 1024 · Low · Transparent PNG`}</p>
            {Array.isArray(allConfirm.preview.names) ? <ul className="space-y-1 text-white/75">{allConfirm.preview.names.map((name) => <li key={String(name)}>{String(name)}</li>)}</ul> : null}
            {allConfirm.mode === 'image' ? <p>{costLine(settings, Number(allConfirm.preview.retry ? allConfirm.preview.failed ?? allConfirm.preview.toGenerate ?? 0 : allConfirm.preview.toGenerate ?? 0))}</p> : <p>Estimated API cost: none. This local test does not call OpenAI.</p>}
            {allConfirm.mode === 'image' && typeof allConfirm.preview.paidBlocker === 'string' ? <p className="text-amber-100">{allConfirm.preview.paidBlocker}</p> : null}
            <p className="text-white/70">Generation can take time. Paid mode incurs API charges. Nothing is published automatically.</p>
            <div className="flex flex-wrap gap-2">
              <button
                className="rounded-full bg-white px-4 py-2 text-sm text-black disabled:opacity-40"
                disabled={allConfirm.mode === 'image' && typeof allConfirm.preview.paidBlocker === 'string' && !allConfirm.preview.retry}
                onClick={() => {
                  const pending = allConfirm
                  setAllConfirm(null)
                  if (pending.preview.retry) {
                    void post('/api/admin/prime/foundry/generate-all', { action: 'retry' })
                    return
                  }
                  void post('/api/admin/prime/foundry/generate-all', {
                    action: 'create',
                    mode: pending.mode,
                    scope: pending.preview.scope === 'certification' || pending.preview.scope === 'cancel-test' ? pending.preview.scope : 'catalog',
                    idempotencyKey: `generate-all-${String(pending.preview.scope ?? pending.mode)}-${Date.now().toString(36)}`,
                    spendConfirmed: pending.mode === 'image',
                  })
                }}
                type="button"
              >{allConfirm.preview.retry ? 'Confirm retry' : allConfirm.preview.scope === 'catalog' || !allConfirm.preview.scope ? 'Confirm & Generate All' : 'Confirm local test'}</button>
              <button className="rounded-full bg-white/10 px-4 py-2 text-sm" onClick={() => setAllConfirm(null)} type="button">Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
      {confirm ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center" role="dialog">
          <div className="w-full max-w-md space-y-3 rounded-3xl border border-white/15 bg-[#10141a] p-4">
            <h2 className="text-lg font-semibold">{confirm.title}</h2>
            <p>{confirm.mode === 'svg'
              ? `${confirm.quantity} local ${confirm.quantity === 1 ? 'version' : 'versions'} · geometric master · transparent`
              : `${confirm.quantity} ${confirm.quantity === 1 ? 'image' : 'images'} · GPT Image 2 · 1024 × 1024 · ${qualityLabel} · Transparent`}</p>
            {confirm.mode === 'image' && confirm.codes.length <= 3 ? (
              <ul className="space-y-1 text-sm text-white/75">
                {confirm.codes.map((code) => {
                  const concept = concepts.find((entry) => entry.publicCode === code)
                  return <li key={code}>{concept?.name ?? code}: {concept?.primaryFamily ?? 'unplanned'} — {concept?.primaryMotif ?? 'concept geometry'}</li>
                })}
              </ul>
            ) : null}
            {confirm.mode === 'image' && confirm.codes.length > 3 ? <p className="text-sm text-white/75">Each concept uses its own geometry brief.</p> : null}
            {confirm.mode === 'image' ? (
              <>
                <p className="text-white/70">{costLine(settings, confirm.quantity)}</p>
                <p className="text-white/70">Maximum authorized expenditure: {settings?.dailySpendLimitUsd == null ? 'no daily limit is configured' : `${String(settings.dailySpendLimitUsd)} USD`}.</p>
              </>
            ) : null}
            <p className="text-white/70">{confirm.mode === 'svg' ? 'This creates local geometric artwork and does not call OpenAI.' : confirm.purpose === 'test' && testReady ? 'Confirming starts three GPT Image 2 images at low quality. This is a paid request. The cost is not a verified invoice. Nothing is published.' : liveReady ? 'Confirming starts the authorized image request.' : 'Live image generation is closed. Confirming prepares the request and does not start image generation.'}</p>
            <div className="flex flex-wrap gap-2">
              <button className="rounded-full bg-white px-4 py-2 text-sm text-black disabled:opacity-40" disabled={busy} onClick={() => void submitConfirm()} type="button">Confirm</button>
              <button className="rounded-full bg-white/10 px-4 py-2 text-sm" onClick={() => setConfirm(null)} type="button">Cancel</button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  )
}

function ResultSummary({ summary, concepts, sigils, onReview }: { summary: { kind: 'test' | 'bulk'; codes: string[]; completed: number; failed: number; prepared: boolean; message: string }; concepts: ConceptRow[]; sigils: StoredSigil[]; onReview: (codes: string[]) => void }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3" data-testid="foundry-test-summary">
      <p className="text-sm">{summary.prepared ? 'No images were created.' : summary.kind === 'test' ? `${summary.completed} Sigils Generated` : `${summary.completed} completed · ${summary.failed} failed`}</p>
      {summary.prepared ? <p className="mt-1 text-sm text-white/70">{summary.message}</p> : null}
      {!summary.prepared ? (
        <div className="mt-2 flex gap-2 overflow-auto">
          {summary.codes.map((code) => {
            const concept = concepts.find((entry) => entry.publicCode === code)
            const sigil = sigils.find((entry) => entry.publicCode === code)
            return (
              <div className="w-24 shrink-0 text-center" key={code}>
                <div className="rounded-xl bg-[#070b10] p-2">{sigil ? <img alt="" className="mx-auto h-14 w-14" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sigil.svg)}`} /> : <div className="h-14" />}</div>
                <p className="mt-1 truncate text-xs">{concept?.name ?? code}</p>
                <p className="text-[10px] uppercase tracking-[0.12em] text-white/50">{sigil?.status ?? 'prepared'}</p>
              </div>
            )
          })}
        </div>
      ) : null}
      {!summary.prepared ? <button className="mt-3 rounded-full bg-white/15 px-3 py-1 text-xs" onClick={() => onReview(summary.codes)} type="button">{summary.kind === 'test' ? 'Review Generated Sigils' : 'Review Results'}</button> : null}
    </div>
  )
}

function JobList({ onPost }: { onPost: (path: string, body: unknown) => Promise<unknown> }) {
  const { getToken } = useAuth()
  const [batches, setBatches] = useState<Array<{ id: string; status: string; mode: string; quantity: number; items: Array<{ code: string; status: string; error: string | null }> }>>([])
  const [error, setError] = useState('')
  async function reload() {
    const token = await getToken()
    const result = await apiRequest<{ batches: typeof batches }>('/api/admin/prime/foundry/batches', { method: 'GET' }, token)
    setBatches(result.batches)
    setError('')
  }
  useEffect(() => {
    void reload().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Jobs did not load.'))
  }, [getToken])
  async function act(body: unknown) {
    const result = await onPost('/api/admin/prime/foundry/batches', body)
    if (result && typeof result === 'object' && Array.isArray((result as { batches?: unknown }).batches)) {
      setBatches((result as { batches: typeof batches }).batches)
      return
    }
    await reload()
  }
  return (
    <div className="space-y-3" data-testid="foundry-jobs">
      <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => void reload().catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Jobs did not load.'))} type="button">Refresh jobs</button>
      {error ? <p className="text-sm text-white/60">{error}</p> : null}
      {batches.length === 0 && !error ? <p className="text-sm text-white/60">No batches yet.</p> : null}
      {batches.map((batch) => (
        <article className="rounded-3xl border border-white/10 p-4 text-sm" key={batch.id}>
          <p>{batch.mode} · {batch.status} · {batch.quantity}</p>
          <ul className="mt-2 space-y-1 text-white/70">
            {batch.items.map((item) => (
              <li key={item.code}>{item.code}: {item.status}{item.error ? ` — ${item.error}` : ''}</li>
            ))}
          </ul>
          <div className="mt-3 flex gap-2">
            <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => void act({ action: 'cancel', batchId: batch.id })} type="button">Cancel remaining</button>
            <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => void act({ action: 'retry', batchId: batch.id })} type="button">Retry failed</button>
          </div>
        </article>
      ))}
    </div>
  )
}

function FoundrySearch() {
  const { getToken } = useAuth()
  const [intention, setIntention] = useState('emotional peace')
  const [domain, setDomain] = useState('')
  const [hits, setHits] = useState<Array<{ publicCode?: string; name?: string; domain?: string }>>([])
  const [error, setError] = useState('')
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault()
        const limits = domain
          ? { physical: domain === 'physical' ? 4 : 0, emotional: domain === 'emotional' ? 4 : 0, mental: domain === 'mental' ? 4 : 0, causal: domain === 'causal' ? 4 : 0 }
          : {}
        void getToken()
          .then((token) => apiRequest<{ selections: typeof hits }>('/api/admin/prime/foundry/search', { method: 'POST', body: JSON.stringify({ intention, includeUnpublished: false, limits }) }, token))
          .then((result) => {
            setHits(result.selections)
            setError(result.selections.length === 0 ? 'No published sigils matched.' : '')
          })
          .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : 'Search failed.'))
      }}
    >
      <textarea className="w-full rounded-2xl bg-white/10 p-3" onChange={(event) => setIntention(event.target.value)} value={intention} />
      <label className="block text-sm">Domain
        <select className="mt-1 rounded-xl bg-white/10 px-3 py-2" onChange={(event) => setDomain(event.target.value)} value={domain}>
          <option value="">All domains</option>
          {['physical', 'emotional', 'mental', 'causal'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </label>
      <button className="rounded-full bg-white px-4 py-2 text-sm text-black" type="submit">Search published</button>
      {error ? <p className="text-sm text-white/60">{error}</p> : null}
      <ul className="space-y-2 text-sm">
        {hits.map((hit) => (
          <li key={hit.publicCode}>{hit.name} · {hit.domain} · {hit.publicCode}</li>
        ))}
      </ul>
    </form>
  )
}
