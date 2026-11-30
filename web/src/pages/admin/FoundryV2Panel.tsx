import { useState } from 'react'
import { useAuth } from '@clerk/react'
import { apiRequest } from '../../services/api'

type Candidate = {
  code: string
  name: string
  domain: string
  family: string
  distinct: boolean
  conflict: string | null
  similarityReason: string | null
  legible?: boolean
  svg?: string | null
}

type Summary = {
  generated?: number
  rendered?: number
  certifiedDistinct?: number
  nearDuplicates?: number
  invalid?: number
  blank?: number
  clipped?: number
  dense?: number
  publishedByThisRun?: number
  candidates?: Candidate[]
}

const FAMILIES = ['organic', 'crystalline', 'waveform', 'celestial', 'anatomical', 'neural', 'labyrinth', 'knot', 'runic', 'elemental', 'calligraphic', 'mandala']
const DOMAINS = ['physical', 'emotional', 'mental', 'causal']

export function FoundryV2Panel() {
  const { getToken } = useAuth()
  const [notice, setNotice] = useState('Previews stay in a local workspace until you accept one.')
  const [busy, setBusy] = useState(false)
  const [domain, setDomain] = useState('physical')
  const [summary, setSummary] = useState<Summary | null>(null)
  const [audit, setAudit] = useState<Record<string, unknown> | null>(null)

  async function loadAudit() {
    setAudit(await apiRequest<Record<string, unknown>>('/api/admin/prime/foundry/v2/audit', { method: 'GET' }, await getToken()))
  }

  async function loadDomain(next = domain) {
    const result = await apiRequest<Summary>(`/api/admin/prime/foundry/v2/preview?domain=${next}`, { method: 'GET' }, await getToken())
    setSummary(result)
  }

  async function generate() {
    setBusy(true)
    try {
      const result = await apiRequest<Summary>('/api/admin/prime/foundry/v2/preview', { method: 'POST' }, await getToken(), { timeoutMs: 180_000 })
      setNotice(`Generated ${result.generated ?? 0} previews. Certified distinct ${result.certifiedDistinct ?? 0}. Nothing was published.`)
      await loadDomain()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Preview failed.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4" data-testid="foundry-v2">
      <p className="text-sm text-white/70">{notice}</p>
      <div className="flex flex-wrap gap-2">
        <button className="min-h-11 rounded-full bg-white px-3 text-sm text-black" disabled={busy} onClick={() => void loadAudit().catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Audit failed.'))} type="button">Catalog audit</button>
        <button className="min-h-11 rounded-full bg-white/10 px-3 text-sm" disabled={busy} onClick={() => void generate()} type="button">Generate previews</button>
        <button className="min-h-11 rounded-full bg-white/10 px-3 text-sm" onClick={() => void loadDomain().catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Preview did not load.'))} type="button">Refresh sheet</button>
      </div>
      {audit ? <pre className="overflow-auto rounded-2xl bg-black/30 p-3 text-xs">{JSON.stringify(audit, null, 2)}</pre> : null}
      {summary ? (
        <p className="text-sm">Generated {summary.generated ?? 0}. Distinct {summary.certifiedDistinct ?? 0}. Near duplicates {summary.nearDuplicates ?? 0}. Published by this run {summary.publishedByThisRun ?? 0}.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {DOMAINS.map((item) => (
          <button className={`min-h-11 rounded-full px-3 text-sm ${domain === item ? 'bg-white text-black' : 'bg-white/10'}`} key={item} onClick={() => { setDomain(item); void loadDomain(item) }} type="button">{item}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(summary?.candidates ?? []).map((candidate) => (
          <article className="rounded-2xl bg-white/5 p-2" key={candidate.code}>
            {candidate.svg ? <img alt="" className="aspect-square w-full rounded-xl bg-[#111] object-contain" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(candidate.svg)}`} /> : null}
            <p className="mt-2 text-sm">{candidate.name}</p>
            <p className="text-xs">{candidate.code}</p>
            <p className="text-xs text-white/60">{candidate.family}{candidate.legible === false ? ' · small-size review' : ''}{candidate.distinct ? '' : ` · ${candidate.similarityReason ?? candidate.conflict ?? 'review'}`}</p>
            <details className="mt-2 text-xs text-white/70">
              <summary className="min-h-11 cursor-pointer py-2">Compare versions</summary>
              {candidate.svg ? (
                <div className="flex items-end gap-2">
                  <img alt="" className="h-16 w-16 rounded-lg bg-[#111]" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(candidate.svg)}`} />
                  <img alt="" className="h-8 w-8 rounded bg-[#111]" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(candidate.svg)}`} />
                </div>
              ) : null}
              <p className="mt-1">Preview sizes of this same artwork. Not another sigil.</p>
            </details>
            <label className="mt-2 block text-xs">
              Family
              <select className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2" defaultValue={candidate.family} onChange={(event) => {
                const family = event.target.value
                void getToken().then((auth) => apiRequest(`/api/admin/prime/foundry/v2/preview/${candidate.code}`, { method: 'POST', body: JSON.stringify({ family }) }, auth))
                  .then(() => loadDomain())
                  .catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Regenerate failed.'))
              }}>
                {FAMILIES.map((family) => <option key={family}>{family}</option>)}
              </select>
            </label>
            <button className="mt-2 min-h-11 rounded-full bg-white/10 px-3 text-xs" onClick={() => {
              const confirmed = window.confirm(`Accept ${candidate.code} as a new draft version? Published artwork stays as it is.`)
              if (!confirmed) return
              void getToken().then((auth) => apiRequest('/api/admin/prime/foundry/v2/accept', { method: 'POST', body: JSON.stringify({ code: candidate.code, confirmOverwrite: true }) }, auth))
                .then(() => setNotice(`${candidate.code} was saved as a draft. It was not published.`))
                .catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'Accept failed.'))
            }} type="button">Accept draft</button>
          </article>
        ))}
      </div>
    </div>
  )
}
