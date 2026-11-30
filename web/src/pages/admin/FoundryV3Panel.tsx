import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/react'
import { apiRequest } from '../../services/api'

type Gates = {
  semantic?: string
  uniqueness?: string
  readability?: string
  technical?: string
}

type Candidate = {
  code: string
  name: string
  domain: string
  family: string
  motifId?: string
  constructionId?: string
  reviewStatus?: string
  gates?: Gates
  conflict?: string | null
  similarityReason?: string | null
  plan?: { rationale?: string }
  svg?: string | null
}

type Summary = {
  generated?: number
  database?: string
  motifs?: string[]
  candidates?: Candidate[]
}

const DOMAINS = ['physical', 'emotional', 'mental', 'causal']

export function FoundryV3Panel() {
  const { getToken } = useAuth()
  const [notice, setNotice] = useState('Checking the local V3 pilot.')
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const [domain, setDomain] = useState('physical')
  const [summary, setSummary] = useState<Summary | null>(null)

  async function load(next = domain) {
    const auth = await getToken()
    const body = await apiRequest<Summary>(`/api/admin/prime/foundry/v3/pilot?domain=${next}`, {}, auth)
    setSummary(body)
    setReady(true)
    setNotice(body.generated ? `Local pilot has ${body.generated} candidates. Nothing was written to the database.` : 'The local V3 pilot has not been prepared.')
  }

  async function act(path: string, body: Record<string, unknown>, success: string) {
    setBusy(true)
    try {
      const auth = await getToken()
      const result = await apiRequest<{ message?: string; error?: string }>(path, { method: 'POST', body: JSON.stringify(body) }, auth)
      setNotice(result.message ?? result.error ?? success)
      await load()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'The local review action failed.')
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    void load().catch(() => {
      setReady(false)
      setNotice('V3 review routes are not loaded in this server. Use the local pilot gallery. No review buttons are shown.')
    })
    // The probe runs once. Domain changes call load directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!ready) {
    return <p className="text-sm text-white/70">{notice}</p>
  }

  return (
    <div className="space-y-4" data-testid="foundry-v3">
      <p className="text-sm text-white/70">{notice}</p>
      <div className="flex flex-wrap gap-2">
        {DOMAINS.map((item) => (
          <button className={`min-h-11 rounded-full px-3 text-sm ${domain === item ? 'bg-white text-black' : 'bg-white/10'}`} key={item} onClick={() => { setDomain(item); void load(item).catch((error: unknown) => setNotice(error instanceof Error ? error.message : 'The domain did not load.')) }} type="button">{item}</button>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {(summary?.candidates ?? []).map((candidate) => (
          <article className="rounded-2xl bg-white/5 p-3" key={candidate.code}>
            {candidate.svg ? <img alt="" className="aspect-square w-full rounded-xl bg-[#111] object-contain" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(candidate.svg)}`} /> : <p className="text-sm">Artwork file missing.</p>}
            <p className="mt-2 text-sm">{candidate.name}</p>
            <p className="text-xs">{candidate.code} · {candidate.domain}</p>
            <p className="text-xs text-white/70">{candidate.family} · {candidate.motifId} · {candidate.reviewStatus ?? 'needs_review'}</p>
            <ul className="mt-2 space-y-1 text-xs text-white/80">
              <li>Semantic: {candidate.gates?.semantic ?? 'unknown'}</li>
              <li>Uniqueness: {candidate.gates?.uniqueness ?? 'unknown'}{candidate.conflict ? ` · ${candidate.conflict}` : ''}</li>
              <li>Readability: {candidate.gates?.readability ?? 'unknown'}</li>
              <li>SVG: {candidate.gates?.technical ?? 'unknown'}</li>
            </ul>
            {candidate.gates?.semantic === 'semantic_review_required' || candidate.gates?.uniqueness === 'strong_duplicate' ? <p className="mt-2 text-xs text-amber-200">Unresolved review flag</p> : null}
            <details className="mt-2 text-xs text-white/70">
              <summary className="min-h-11 cursor-pointer py-2">Compare versions</summary>
              <p>{candidate.plan?.rationale}</p>
              <p>{candidate.similarityReason ?? 'No strong duplicate.'}</p>
              {candidate.svg ? <img alt="" className="mt-2 h-16 w-16 rounded bg-[#111]" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(candidate.svg)}`} /> : null}
              <p>The smaller image is this same artwork. The player-frame comparison is in the local compare sheet.</p>
            </details>
            <label className="mt-2 block text-xs">
              Motif
              <select className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2" value={candidate.motifId} onChange={(event) => void act(`/api/admin/prime/foundry/v3/pilot/${candidate.code}`, { motifId: event.target.value }, `${candidate.code} was prepared again locally.`)}>
                {(summary?.motifs ?? [candidate.motifId ?? '']).map((motif) => <option key={motif}>{motif}</option>)}
              </select>
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" disabled={busy} onClick={() => void act('/api/admin/prime/foundry/v3/keep', { code: candidate.code }, 'Published artwork was left unchanged.')} type="button">Keep current artwork</button>
              <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" disabled={busy} onClick={() => {
                const confirmed = window.confirm(`Accept ${candidate.code} for local review? This does not write the database or publish.`)
                if (!confirmed) return
                void act('/api/admin/prime/foundry/v3/review', { code: candidate.code, status: 'accepted_for_review', confirm: true }, 'Accepted for local review.')
              }} type="button">Accept for review</button>
              <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" disabled={busy} onClick={() => void act('/api/admin/prime/foundry/v3/review', { code: candidate.code, status: 'rejected', confirm: true }, 'Rejected in the local pilot.')} type="button">Reject</button>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
