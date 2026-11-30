import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'

interface AgentMessage {
  role: 'user' | 'assistant'
  content: string
}

interface ProposalExplanations {
  assumptions: string
  sigils: string
  colors: string
  audio: string
  duration: string
}

export interface AgentTurn {
  applied: false
  followUp: string | null
  notice: string | null
  explanation: string
  explanations?: ProposalExplanations
  gaps: string[]
  proposal: PrimePrescription | null
  liveCall: boolean
}

function AgentIcon() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="16" rx="2" stroke="currentColor" strokeWidth="1.5" width="18" x="3" y="4" />
      <path d="M12 5h8v14h-8z" fill="currentColor" />
      <path d="M6 9h4M6 12h4M6 15h3" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
    </svg>
  )
}

export function PrimeAgentPanel({
  dirty,
  layout = 'overlay',
  mode = 'compose',
  onApplyChanges,
  onOpenChange,
  onUndo,
  history,
  onUse,
  onUserMessage,
  open,
  canUndo = false,
  playback = 'waiting',
  requestAdjust,
  requestTurn,
}: {
  dirty: boolean
  layout?: 'inline' | 'overlay'
  mode?: 'compose' | 'adjust'
  onApplyChanges?: (prescription: PrimePrescription, revision: number) => void
  onOpenChange?: (open: boolean) => void
  onUndo?: () => void
  history?: ReactNode
  onUse: (prescription: PrimePrescription) => void
  onUserMessage?: (text: string) => void
  open?: boolean
  canUndo?: boolean
  playback?: 'waiting' | 'running' | 'paused'
  requestAdjust?: (text: string, signal: AbortSignal) => Promise<{ proposal: PrimePrescription | null; reason: string | null; deferred: string[]; revision?: number; undo?: boolean }>
  requestTurn: (messages: AgentMessage[], signal: AbortSignal) => Promise<AgentTurn>
}) {
  const [internalOpen, setInternalOpen] = useState(layout === 'inline')
  const shown = layout === 'inline' || (open ?? internalOpen)
  const [portrait, setPortrait] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(orientation: portrait)')
    const update = () => setPortrait(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  function setOpen(next: boolean) {
    setInternalOpen(next)
    onOpenChange?.(next)
  }
  const [messages, setMessages] = useState<AgentMessage[]>([])
  const [composer, setComposer] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [turn, setTurn] = useState<AgentTurn | null>(null)
  const [pending, setPending] = useState<PrimePrescription | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => () => abortRef.current?.abort(), [])

  const [adjustNotice, setAdjustNotice] = useState('')
  const [adjustProposal, setAdjustProposal] = useState<PrimePrescription | null>(null)
  const [adjustRevision, setAdjustRevision] = useState<number | null>(null)

  async function send(history: AgentMessage[]) {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setError('')
    setPending(null)
    try {
      const next = await requestTurn(history, controller.signal)
      if (controller.signal.aborted) {
        return
      }
      const reply = next.followUp || next.explanation
      setTurn(next)
      setMessages([...history, { role: 'assistant', content: reply }])
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(caught instanceof Error ? caught.message : 'The agent could not answer. Manual controls still work.')
      }
    } finally {
      if (abortRef.current === controller) {
        setLoading(false)
      }
    }
  }

  async function submit() {
    const content = composer.trim()
    if (!content || loading) {
      return
    }
    const history = [...messages, { role: 'user' as const, content }]
    setMessages(history)
    setComposer('')
    onUserMessage?.(content)
    if (mode === 'adjust' && requestAdjust) {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setLoading(true)
      setError('')
      try {
        const result = await requestAdjust(content, controller.signal)
        if (controller.signal.aborted) {
          return
        }
        if (result.undo) {
          onUndo?.()
          setAdjustProposal(null)
          setAdjustNotice(result.reason ?? 'The previous applied session was restored.')
          setMessages([...history, { role: 'assistant', content: result.reason ?? 'The previous applied session was restored.' }])
          return
        }
        setAdjustProposal(result.proposal)
        setAdjustRevision(result.revision ?? null)
        const deferred = result.deferred.length > 0 ? ` ${result.deferred.join(' ')}` : ''
        setAdjustNotice(result.reason ?? (result.proposal ? `Review this change, then apply it.${deferred}` : 'No change was proposed.'))
        setMessages([...history, { role: 'assistant', content: result.reason ?? 'A change is ready to review.' }])
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : 'The change could not be checked.')
        }
      } finally {
        if (abortRef.current === controller) {
          setLoading(false)
        }
      }
      return
    }
    void send(history)
  }

  function useProposal() {
    if (!turn?.proposal) {
      return
    }
    if (dirty) {
      setPending(turn.proposal)
      return
    }
    onUse(turn.proposal)
  }

  return (
    <>
      {shown ? (
        <aside
          className={
            layout === 'inline'
              ? 'flex min-h-[24rem] flex-col rounded-3xl border border-white/10 bg-white/5 p-4 text-sm text-white'
              : portrait
                ? 'absolute inset-x-2 bottom-2 z-[70] flex max-h-[78dvh] flex-col rounded-3xl border border-white/10 bg-[#070b10]/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-sm text-white'
                : 'absolute bottom-16 right-3 z-[70] flex h-[min(32rem,70vh)] w-[min(24rem,calc(100%-1.5rem))] flex-col rounded-3xl border border-white/10 bg-[#070b10]/95 p-4 text-sm text-white'
          }
          data-testid={layout === 'inline' ? 'prime-agent' : portrait ? 'prime-agent-portrait' : 'prime-agent-float'}
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xs uppercase tracking-[0.22em] text-white/60">Prime Agent</h2>
            {layout === 'overlay' ? (
            <button
              aria-label="Hide agent"
              className="grid h-9 w-9 place-items-center rounded-full border border-white/20"
              onClick={() => setOpen(false)}
              type="button"
            >
              <AgentIcon />
            </button>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-white/60">
            {mode === 'adjust'
              ? playback === 'running'
                ? 'Ask for a change to the running session. Apply Changes is required, and closing this chat leaves playback running.'
                : playback === 'paused'
                  ? 'Ask for a change. Apply Changes is required. Playback stays paused until Resume.'
                  : 'Ask for a change. Apply Changes is required. Playback is still waiting.'
              : 'Describe an intention. Review the proposal, then use it as a draft. Apply and Start stay separate.'}
          </p>
          <div className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto pr-1">
            {history}
            {messages.map((message, index) => (
              <p
                className={message.role === 'user' ? 'rounded-2xl bg-white/10 p-2 text-xs' : 'rounded-2xl bg-white/5 p-2 text-xs text-white/80'}
                key={`${message.role}-${index}`}
              >
                {message.content}
              </p>
            ))}
            {loading ? <p className="text-xs text-white/50">Composing…</p> : null}
            {error ? <p className="text-xs text-red-200">{error}</p> : null}
            {turn?.notice ? <p className="text-xs text-white/50">{turn.notice}</p> : null}
            {adjustNotice ? <p className="text-xs text-white/70">{adjustNotice}</p> : null}
            {adjustProposal ? (
              <div className="flex flex-wrap gap-2">
                <button className="min-h-11 rounded-full bg-white px-3 py-1 text-black" onClick={() => adjustRevision != null && onApplyChanges?.(adjustProposal, adjustRevision)} type="button">
                  Apply Changes
                </button>
                <button className="min-h-11 rounded-full bg-white/10 px-3 py-1" disabled={!canUndo} onClick={onUndo} type="button">
                  Undo Last Change
                </button>
              </div>
            ) : null}
            {mode === 'compose' && turn?.proposal ? (
              <div className="rounded-2xl border border-white/15 p-3 text-xs">
                <p className="uppercase tracking-[0.16em] text-white/50">{turn.proposal.sessionName}</p>
                <ul className="mt-2 space-y-1 text-white/75">
                  <li>{turn.explanations?.assumptions}</li>
                  <li>{turn.explanations?.sigils}</li>
                  <li>{turn.explanations?.colors}</li>
                  <li>{turn.explanations?.audio}</li>
                  <li>{turn.explanations?.duration}</li>
                </ul>
                {pending ? (
                  <div className="mt-3 space-y-2">
                    <p>This replaces the manual draft you have not applied.</p>
                    <div className="flex flex-wrap gap-2">
                      <button className="rounded-full bg-white px-3 py-1 text-black" onClick={() => { onUse(pending); setPending(null) }} type="button">
                        Replace draft
                      </button>
                      <button className="rounded-full bg-white/10 px-3 py-1" onClick={() => setPending(null)} type="button">
                        Keep current draft
                      </button>
                      <button className="rounded-full bg-white/10 px-3 py-1" onClick={() => setPending(null)} type="button">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button className="mt-3 rounded-full bg-white px-3 py-1 text-black" onClick={useProposal} type="button">
                    Use proposal
                  </button>
                )}
              </div>
            ) : null}
          </div>
          <label className="mt-3 block text-xs text-white/60">
            Message
            <textarea
              className="mt-1 h-20 w-full rounded-2xl bg-white/10 p-2 text-sm text-white"
              onChange={(event) => setComposer(event.target.value)}
              value={composer}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white px-4 text-sm text-black" disabled={loading || composer.trim().length < 3} onClick={submit} type="button">
              Send
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-white/10 px-4 text-sm"
              onClick={() => abortRef.current?.abort()}
              type="button"
            >
              Cancel
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-white/10 px-4 text-sm"
              disabled={loading || messages.every((message) => message.role !== 'user')}
              onClick={() => {
                const history = [...messages]
                while (history.length > 0 && history[history.length - 1]?.role === 'assistant') {
                  history.pop()
                }
                if (history.length === 0) {
                  return
                }
                void send(history)
              }}
              type="button"
            >
              Retry
            </button>
            <button
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-white/10 px-4 text-sm"
              onClick={() => {
                abortRef.current?.abort()
                setMessages([])
                setTurn(null)
                setError('')
                setPending(null)
              }}
              type="button"
            >
              Clear
            </button>
            <button className="inline-flex min-h-11 items-center justify-center rounded-full bg-white/10 px-4 text-sm" onClick={() => setOpen(false)} type="button">
              Return to manual mode
            </button>
          </div>
        </aside>
      ) : null}
    </>
  )
}
