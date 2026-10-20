import { useMemo, useState } from 'react'
import { useAuth } from '@clerk/react'
import { PILOT_SIGILS, renderPilotSigil, type SigilStatus } from '../../../../api/src/modules/prime/core/catalog.ts'
import { DOMAIN_TARGETS } from '../../../../api/src/modules/prime/core/manifest.ts'
import { catalogCompleteness, CATALOG_APPROVAL, proposedCatalog } from '../../../../api/src/modules/prime/core/proposedCatalog.ts'
import { ASSUMPTION_PRESETS } from '../../../../api/src/modules/prime/core/presets.ts'
import { detectDomains, retrieveSigils } from '../../../../api/src/modules/prime/core/retrieval.ts'
import { isPrimeClientEnabled } from '../../features/prime/primeFlag'
import { apiRequest } from '../../services/api'

const TABS = ['Overview', 'Library', 'Generate', 'Batches', 'Review', 'Presets', 'AI Search', 'Proposal', 'Settings'] as const

export function SigilFoundryPage() {
  const { getToken } = useAuth()
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview')
  const [statusFilter, setStatusFilter] = useState<'all' | SigilStatus>('all')
  const [query, setQuery] = useState('')
  const [intention, setIntention] = useState('confidence, financial stability, happiness, and physical energy')
  const [notice, setNotice] = useState('Pilot catalog is local. Review actions use the API when Prime is enabled there.')
  const rendered = useMemo(() => PILOT_SIGILS.map((sigil) => ({ sigil, art: renderPilotSigil(sigil) })), [])
  const catalog = catalogCompleteness()
  const catalogIssues = catalog.approval === CATALOG_APPROVAL ? [`Catalog approval is ${CATALOG_APPROVAL}. Image generation stays closed.`] : []

  if (!isPrimeClientEnabled()) {
    return <p className="text-sm text-white/70">Sigil Foundry is disabled.</p>
  }

  const visible = rendered.filter(({ sigil }) => {
    const statusOk = statusFilter === 'all' || sigil.status === statusFilter
    const text = `${sigil.name} ${sigil.publicCode} ${sigil.category}`.toLowerCase()
    return statusOk && text.includes(query.toLowerCase())
  })

  async function post(path: string, body: unknown) {
    const token = await getToken()
    const result = await apiRequest<Record<string, unknown>>(path, { method: 'POST', body: JSON.stringify(body) }, token)
    setNotice(JSON.stringify(result).slice(0, 280))
  }

  const search = retrieveSigils(PILOT_SIGILS, {
    intention,
    threshold: 0.1,
    limits: { physical: 2, emotional: 2, mental: 2, causal: 2 },
    includeUnpublished: true,
  })

  return (
    <section className="space-y-4 text-white">
      <header>
        <p className="text-xs uppercase tracking-[0.28em] text-violet-200/70">Prime</p>
        <h1 className="mt-2 text-3xl font-semibold">Sigil Foundry</h1>
        <p className="mt-2 max-w-3xl text-sm text-white/70">{notice}</p>
      </header>
      <div className="flex flex-wrap gap-2">
        {TABS.map((item) => (
          <button
            className={`rounded-full px-3 py-1 text-xs uppercase tracking-[0.14em] ${tab === item ? 'bg-white text-black' : 'bg-white/10'}`}
            key={item}
            onClick={() => setTab(item)}
            type="button"
          >
            {item}
          </button>
        ))}
      </div>

      {tab === 'Overview' ? (
        <div className="grid gap-3 md:grid-cols-4">
          <article className="rounded-3xl border border-white/10 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Pilot</p>
            <p className="mt-2 text-3xl">{PILOT_SIGILS.length}</p>
          </article>
          <article className="rounded-3xl border border-white/10 p-4">
            <p className="text-xs uppercase tracking-[0.16em] text-white/50">Full catalog</p>
            <p className="mt-2 text-3xl">{catalog.total}</p>
            <p className="text-xs text-white/50">Approval pending. Images stay closed.</p>
          </article>
          {Object.entries(DOMAIN_TARGETS).map(([domain, count]) => (
            <article className="rounded-3xl border border-white/10 p-4" key={domain}>
              <p className="text-xs uppercase tracking-[0.16em] text-white/50">{domain}</p>
              <p className="mt-2 text-3xl">{catalog.counts[domain as keyof typeof catalog.counts]} / {count}</p>
            </article>
          ))}
          <p className="md:col-span-4 text-sm text-amber-100/80">{catalogIssues[0]}</p>
        </div>
      ) : null}

      {tab === 'Library' || tab === 'Review' ? (
        <div>
          <div className="mb-3 flex gap-2">
            <input
              className="rounded-xl bg-white/10 px-3 py-2 text-sm"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search"
              value={query}
            />
            <select
              className="rounded-xl bg-white/10 px-3 py-2 text-sm"
              onChange={(event) => setStatusFilter(event.target.value as 'all' | SigilStatus)}
              value={statusFilter}
            >
              {['all', 'published', 'approved', 'pending_review', 'rejected', 'draft'].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map(({ sigil, art }) => (
              <article className="rounded-3xl border border-white/10 bg-white/[0.03] p-3" key={sigil.publicCode}>
                <img alt="" className="mx-auto h-28 w-28" src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(art.svg)}`} />
                <h2 className="mt-2 text-lg">{sigil.name}</h2>
                <p className="text-xs text-white/50">{sigil.publicCode}</p>
                <p className="text-xs uppercase tracking-[0.14em] text-white/60">
                  {sigil.domain} · {sigil.category} · {sigil.status}
                </p>
                <p className="mt-2 text-sm text-white/80">{sigil.assumptionStatement}</p>
                {tab === 'Review' ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="rounded-full bg-white/15 px-3 py-1 text-xs" onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'approved' })} type="button">
                      Approve
                    </button>
                    <button className="rounded-full bg-white/15 px-3 py-1 text-xs" onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'published' })} type="button">
                      Publish
                    </button>
                    <button className="rounded-full bg-white/10 px-3 py-1 text-xs" onClick={() => void post('/api/admin/prime/foundry/review', { publicCode: sigil.publicCode, status: 'rejected' })} type="button">
                      Reject
                    </button>
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </div>
      ) : null}

      {tab === 'Generate' ? (
        <div className="space-y-3">
          <p className="text-sm text-white/70">
            Pilot jobs stay capped at 12. A Foundry batch accepts 1–50, and live image calls stay off.
          </p>
          <button
            className="rounded-full bg-white px-4 py-2 text-sm text-black"
            onClick={() =>
              void post('/api/admin/prime/foundry/jobs', {
                action: 'enqueue',
                operation: 'generate',
                codes: PILOT_SIGILS.map((sigil) => sigil.publicCode),
              })
            }
            type="button"
          >
            Queue pilot
          </button>
          <button className="ml-2 rounded-full bg-white/15 px-4 py-2 text-sm" onClick={() => void post('/api/admin/prime/foundry/jobs', { action: 'tick' })} type="button">
            Run one job
          </button>
          <button className="ml-2 rounded-full bg-white/10 px-4 py-2 text-sm" onClick={() => void post('/api/admin/prime/foundry/jobs', { action: 'pause' })} type="button">
            Pause
          </button>
        </div>
      ) : null}

      {tab === 'Batches' ? (
        <div className="space-y-3">
          <p className="text-sm text-white/70">
            SVG batches rasterize a transparent PNG for review. Image mode asks for a cost confirmation and does not call OpenAI.
          </p>
          {[10, 25, 50].map((quantity) => (
            <button
              className="mr-2 rounded-full bg-white/15 px-4 py-2 text-sm"
              key={quantity}
              onClick={() =>
                void post('/api/admin/prime/foundry/batches', {
                  action: 'create',
                  mode: 'svg',
                  quantity,
                  idempotencyKey: `proposed-svg-${quantity}`,
                  codes: proposedCatalog()
                    .filter((entry) => entry.conceptStatus === 'draft')
                    .slice(0, quantity)
                    .map((entry) => entry.publicCode),
                  estimatedUnitUsd: null,
                })
              }
              type="button"
            >
              Preset {quantity}
            </button>
          ))}
          <button className="rounded-full bg-white px-4 py-2 text-sm text-black" onClick={() => void post('/api/admin/prime/foundry/batches', { action: 'run' })} type="button">
            Run one item
          </button>
        </div>
      ) : null}

      {tab === 'Proposal' ? (
        <div className="space-y-3">
          <p className="text-sm text-white/70">Dev harness. This inspects a proposal and does not apply, save, or publish it. The model call is mocked.</p>
          <button
            className="rounded-full bg-white px-4 py-2 text-sm text-black"
            onClick={() => void post('/v1/prime/agent/propose', { intention })}
            type="button"
          >
            Propose
          </button>
        </div>
      ) : null}
      {tab === 'Presets' ? (
        <div className="grid gap-3 md:grid-cols-2">
          {ASSUMPTION_PRESETS.map((preset) => (
            <article className="rounded-3xl border border-white/10 p-4" key={preset.publicCode}>
              <h2 className="text-lg">{preset.name}</h2>
              <p className="text-xs text-white/50">{preset.status}</p>
              <p className="mt-2 text-sm text-white/80">{preset.description}</p>
              <p className="mt-2 text-xs text-white/60">{preset.sigilCodes.join(', ')}</p>
            </article>
          ))}
        </div>
      ) : null}

      {tab === 'AI Search' ? (
        <div className="space-y-3">
          <textarea className="w-full rounded-2xl bg-white/10 p-3" onChange={(event) => setIntention(event.target.value)} value={intention} />
          <p className="text-xs uppercase tracking-[0.16em] text-white/50">Domains: {detectDomains(intention).join(', ')}</p>
          <ul className="space-y-2">
            {search.map((hit) => (
              <li className="rounded-2xl border border-white/10 p-3" key={hit.publicCode}>
                <p className="font-medium">{hit.name}</p>
                <p className="text-xs text-white/60">
                  {hit.domain} · score {hit.score} · {hit.keywords.join(', ') || 'semantic'}
                </p>
                <p className="text-sm text-white/80">{hit.explanation}</p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {tab === 'Settings' ? (
        <div className="max-w-xl space-y-2 text-sm text-white/75">
          <p>Models are read from PRIME_FOUNDRY_GENERATION_MODEL and PRIME_FOUNDRY_EMBEDDING_MODEL on the server.</p>
          <p>Live OpenAI image calls stay off. The displayed image rate, when an administrator sets one, is an estimate.</p>
          <p>Approve and Publish are separate. A failed transparency check cannot be published.</p>
          <p>Draft SVG is not returned by the session sigil route. That route lists published records only.</p>
          <p>Local face and sigil bytes stay out of production. The asset driver refuses NODE_ENV=production.</p>
        </div>
      ) : null}
    </section>
  )
}
