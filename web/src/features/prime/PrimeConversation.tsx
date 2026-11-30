import { useEffect, useRef, useState } from 'react'
import { publishedPilotSigils } from '../../../../api/src/modules/prime/core/catalog.ts'
import { imageGlyphName } from '../../../../api/src/modules/prime/core/imageGlyphIndex.ts'
import { amritaGlyphUrl } from './amritaGlyphs'
import { PRIME_MUSIC_TRACKS } from '../../../../api/src/modules/prime/core/musicCatalog.ts'
import { musicGainToPercent } from '../../../../api/src/modules/prime/core/playerControls.ts'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import type { GuideTopic } from './PrimeComposer'

function sigilName(code: string) {
  return publishedPilotSigils().find((sigil) => sigil.publicCode === code)?.name ?? code
}

function patternName(formula: string) {
  if (formula === 'demo-still') return 'Still'
  if (formula === 'demo-rise') return 'Rise'
  if (formula === 'demo-warm') return 'Warm'
  return formula
}

export type TranscriptItem =
  | { id: string; kind: 'welcome' }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'note'; text: string }
  | { id: string; kind: 'question'; topic: GuideTopic; status: 'active' | 'done'; value?: string }
  | {
      id: string
      kind: 'proposal'
      prescription: PrimePrescription
      explanation: string
      gaps: string[]
      executionMode?: 'live_ai' | 'deterministic_fallback'
      fallbackReason?: string | null
      modelName?: string | null
    }

const APPROACHES = [
  ['surface', 'Surface Charging'],
  ['deep', 'Deep Cleansing'],
  ['balanced', 'Balanced Session'],
  ['prime-decide', 'Let Prime Decide'],
] as const

const agentBubble = 'mr-auto max-w-[92%] rounded-3xl rounded-bl-md bg-white/10 p-3 text-sm text-white'
const userBubble = 'ml-auto max-w-[85%] rounded-3xl rounded-br-md bg-cyan-100/15 p-3 text-sm text-white'

export function PrimeConversation({
  busy,
  canEnter,
  compact = false,
  confirmReplace,
  interactive,
  items,
  onAnswer,
  onApply,
  onCreate,
  onDecide,
  onEnter,
  onGuide,
  onKeep,
  onReplace,
  onSend,
  onSkip,
  onSurprise,
  unapplied = false,
}: {
  busy: boolean
  canEnter: boolean
  compact?: boolean
  confirmReplace: boolean
  interactive: boolean
  items: TranscriptItem[]
  onAnswer: (topic: GuideTopic, value: string) => void
  onApply: () => void
  onCreate: () => void
  onDecide: (topic: GuideTopic) => void
  onEnter: () => void
  onGuide: () => void
  onKeep: () => void
  onReplace: () => void
  onSend: (text: string) => void
  onSkip: (topic: GuideTopic) => void
  onSurprise: () => void
  unapplied?: boolean
}) {
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)
  const history = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = history.current
    if (!node) return
    node.scrollTop = node.scrollHeight
  }, [items, busy])

  function revealComposer() {
    const node = field.current
    if (!node) return
    node.scrollIntoView({ block: 'nearest' })
  }

  return (
    <section className={`flex min-h-[22rem] flex-col rounded-3xl border border-white/15 bg-black/40 backdrop-blur-sm ${compact ? 'max-h-[70vh]' : 'h-[min(40rem,62dvh)]'}`} data-testid={compact ? 'prime-transcript' : 'prime-agent'}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-4" data-testid="prime-chat-history" ref={history}>
        {items.map((item) => {
          if (item.kind === 'welcome') {
            return (
              <article className={agentBubble} data-testid="prime-welcome" key={item.id}>
                <p>Welcome to RAYD8 Prime! I'm your Prime Agent. Tell me what you'd like to focus on, and I'll help create a personalized session for you.</p>
                {interactive ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-3 text-left text-xs text-white" data-testid="prime-guide" onClick={onGuide} type="button">
                      <span className="block font-semibold">Guide Me</span>
                      <span className="text-white/75">Help me build a session.</span>
                    </button>
                    <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-3 text-left text-xs text-white" data-testid="prime-surprise" onClick={onSurprise} type="button">
                      <span className="block font-semibold">Surprise Me</span>
                      <span className="text-white/75">Create a randomized session.</span>
                    </button>
                  </div>
                ) : null}
              </article>
            )
          }
          if (item.kind === 'user') {
            return (
              <p className={userBubble} key={item.id}>
                {item.text}
              </p>
            )
          }
          if (item.kind === 'note') {
            const failed = /could not|did not|unable/i.test(item.text)
            return (
              <p className={`${agentBubble} ${failed ? 'text-amber-100' : ''}`} key={item.id} role={failed ? 'alert' : 'status'}>
                {item.text}
              </p>
            )
          }
          if (item.kind === 'question') {
            return (
              <QuestionCard
                interactive={interactive && item.status === 'active'}
                item={item}
                key={item.id}
                onAnswer={onAnswer}
                onDecide={onDecide}
                onSkip={onSkip}
              />
            )
          }
          const music = PRIME_MUSIC_TRACKS.find((track) => track.id === item.prescription.audio.musicId)?.name ?? 'Approved soundtrack'
          const glyphIds = [...new Set(item.prescription.hexGrid.glyphPool.map((pick) => pick.id))]
          const glyphFocus = item.prescription.hexGrid.glyphFocus
          const domainLine = (entries: Array<{ sigilCode: string }>) => entries.length > 0 ? entries.map((entry) => sigilName(entry.sigilCode)).join(', ') : 'None matched'
          const playback = item.prescription.audio.audioMode === 'music' ? 'Music' : item.prescription.audio.audioMode === 'both' ? 'Music and visuals' : item.prescription.cymatics.enabled ? 'Visuals' : 'Neither'
          const intensity = item.prescription.playlists.physical[0]?.amplification ?? 4
          return (
            <article className={agentBubble} data-testid="prime-proposal" key={item.id}>
              <p className="text-xs uppercase tracking-[0.16em] text-white/60">Your RAYD8 Prime Session</p>
              {item.executionMode === 'live_ai' ? (
                <p className="mt-2 text-xs text-white/80" data-testid="prime-agent-mode">Live AI. Composed by {item.modelName || 'the selected model'}.</p>
              ) : item.fallbackReason === 'local_composition' ? (
                <p className="mt-2 text-xs text-white/80" data-testid="prime-agent-mode">Composed from published sigils. No model call was made.</p>
              ) : (
                <p className="mt-2 text-xs text-amber-100" data-testid="prime-agent-mode">The model did not compose this proposal.</p>
              )}
              <h2 className="mt-1 text-base font-semibold">{item.prescription.sessionName}</h2>
              <p className="mt-2 text-white/80">{item.explanation}</p>
              <ul className="mt-3 space-y-1 text-white/85">
                <li>Intention: {item.prescription.intention || 'Balanced default'}</li>
                <li data-testid="prime-proposal-glyphs">Image Glyph focus: {glyphFocus === 'general' && glyphIds.length === 0 ? 'General wellness, full original library' : `${glyphFocus}, ${glyphIds.length} distinct`}</li>
                <li>Duration: {item.prescription.durationInfinite ? 'Infinite' : `${item.prescription.durationMinutes} minutes`}</li>
                <li>Physical: {domainLine(item.prescription.playlists.physical)}</li>
                <li>Emotional: {domainLine(item.prescription.playlists.emotional)}</li>
                <li>Mental: {domainLine(item.prescription.playlists.mental)}</li>
                <li>Causal: {domainLine(item.prescription.playlists.causal)}</li>
                <li>Visuals: {patternName(item.prescription.cymatics.formula)}, intensity {item.prescription.cymatics.patternResponse.toFixed(2)}, speed {item.prescription.cymatics.motion.toFixed(2)}</li>
                <li>Music: {music}. {playback}, volume {musicGainToPercent(item.prescription.audio.musicGain)}%</li>
                <li>Intensity: {intensity}</li>
              </ul>
              {glyphIds.length > 0 ? (
                <details className="mt-3" data-testid="prime-proposal-glyph-preview">
                  <summary className="min-h-11 cursor-pointer text-xs text-white/75">Image Glyph preview</summary>
                  <ul className="mt-2 grid grid-cols-3 gap-2">
                    {glyphIds.map((id) => (
                      <li className="text-center text-[10px] text-white/80" key={id}>
                        <img alt={imageGlyphName(id)} className="mx-auto h-14 w-14 object-contain" src={amritaGlyphUrl(id)} />
                        {imageGlyphName(id)}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
              {item.gaps.map((gap) => (
                <p className="mt-2 text-xs text-white/60" key={gap}>{gap}</p>
              ))}
              {interactive ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-3 text-xs text-white" onClick={() => field.current?.focus()} type="button">
                    Refine Session
                  </button>
                  <button className="min-h-11 rounded-full bg-white px-3 text-xs text-black" data-testid="prime-apply" onClick={onApply} type="button">
                    Apply Session
                  </button>
                </div>
              ) : null}
              {confirmReplace ? (
                <div className="mt-3 space-y-2">
                  <p>This replaces manual changes that have not been applied.</p>
                  <div className="flex flex-wrap gap-2">
                    <button className="min-h-11 rounded-full bg-white px-3 text-xs text-black" onClick={onReplace} type="button">Replace draft</button>
                    <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" onClick={onKeep} type="button">Keep current draft</button>
                  </div>
                </div>
              ) : null}
            </article>
          )
        })}
        {busy ? <p className={agentBubble} data-testid="prime-chat-busy" role="status">The Prime Agent is composing a session.</p> : null}
      </div>
      {interactive ? (
        <form
          className="shrink-0 border-t border-white/10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          onSubmit={(event) => {
            event.preventDefault()
            const value = text.trim()
            if (!value || busy) return
            setText('')
            onSend(value)
          }}
        >
          <label className="block text-xs text-white/70">
            Message
            <textarea
              className="mt-1 max-h-24 min-h-11 w-full resize-none rounded-2xl bg-white/10 p-3 text-sm text-white"
              data-testid="prime-chat-input"
              onChange={(event) => setText(event.target.value)}
              onFocus={revealComposer}
              ref={field}
              rows={2}
              value={text}
            />
          </label>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <button className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full bg-white px-4 text-sm text-black disabled:cursor-not-allowed disabled:opacity-60" disabled={busy || text.trim().length < 3} title={busy ? 'The Prime Agent is composing a session.' : text.trim().length < 3 ? 'Enter at least 3 characters.' : 'Send this message'} type="submit">
              Send
            </button>
            {canEnter || unapplied ? (
              <button
                className={`min-h-11 rounded-full px-4 text-sm ${canEnter ? 'bg-white font-semibold text-black' : 'cursor-not-allowed bg-white/30 text-white/70'}`}
                data-testid="prime-enter"
                disabled={!canEnter}
                onClick={onEnter}
                title={canEnter ? 'Start the applied session' : 'Apply the unapplied changes before starting.'}
                type="button"
              >
                Start Session
              </button>
            ) : null}
            <button className="min-h-11 px-2 text-xs text-white/75 underline" data-testid="prime-create-session" onClick={onCreate} type="button">
              Create My RAYD8 Prime Session
            </button>
          </div>
          {canEnter ? <p className="mt-2 text-sm font-medium" data-testid="prime-session-ready">Your RAYD8 Prime session is ready.</p> : null}
          {unapplied ? <p className="mt-2 text-xs text-amber-100" data-testid="prime-unapplied">There are unapplied changes. Apply them before starting.</p> : null}
        </form>
      ) : null}
    </section>
  )
}

function QuestionCard({
  interactive,
  item,
  onAnswer,
  onDecide,
  onSkip,
}: {
  interactive: boolean
  item: Extract<TranscriptItem, { kind: 'question' }>
  onAnswer: (topic: GuideTopic, value: string) => void
  onDecide: (topic: GuideTopic) => void
  onSkip: (topic: GuideTopic) => void
}) {
  const [value, setValue] = useState('')
  const prompt =
    item.topic === 'intention'
      ? 'What should this session emphasize?'
      : item.topic === 'approach'
        ? 'Which session approach do you prefer?'
        : item.topic === 'intensity'
          ? 'How strong should the session feel?'
          : item.topic === 'audio'
            ? 'Silent visuals, music, or both?'
            : item.topic === 'duration'
              ? 'How long should the session run?'
              : `What ${item.topic} focus should the session hold?`
  return (
    <article className={agentBubble} data-testid={interactive ? 'prime-question' : `prime-question-${item.topic}`}>
      <p className="text-xs uppercase tracking-[0.14em] text-white/55">{item.topic}</p>
      <p className="mt-1">{item.value ?? prompt}</p>
      {interactive && item.topic === 'approach' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {APPROACHES.map(([id, label]) => (
            <button className="min-h-11 rounded-full bg-white/15 px-3 text-xs" key={id} onClick={() => onAnswer(item.topic, id)} type="button">
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && (item.topic === 'intention' || item.topic === 'physical' || item.topic === 'emotional' || item.topic === 'mental' || item.topic === 'causal') ? (
        <div className="mt-3 flex gap-2">
          <input className="min-h-11 flex-1 rounded-2xl bg-white/10 px-3 text-sm" onChange={(event) => setValue(event.target.value)} value={value} />
          <button className="min-h-11 rounded-full bg-white px-3 text-xs text-black" disabled={value.trim().length < 2} onClick={() => onAnswer(item.topic, value.trim())} type="button">
            Continue
          </button>
        </div>
      ) : null}
      {interactive && item.topic === 'intensity' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ['3', 'Gentle'],
            ['4', 'Moderate'],
            ['6', 'Strong'],
          ].map(([id, label]) => (
            <button className="min-h-11 rounded-full bg-white/15 px-3 text-xs" key={id} onClick={() => onAnswer(item.topic, id)} type="button">
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && item.topic === 'audio' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            ['cymatics', 'Visuals'],
            ['music', 'Music'],
            ['both', 'Music and visuals'],
          ].map(([mode, label]) => (
            <button className="min-h-11 rounded-full bg-white/15 px-3 text-xs" key={mode} onClick={() => onAnswer(item.topic, mode)} type="button">
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && item.topic === 'duration' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {[15, 30, 45, 60, 90].map((minutes) => (
            <button className="min-h-11 rounded-full bg-white/15 px-3 text-xs" key={minutes} onClick={() => onAnswer(item.topic, String(minutes))} type="button">
              {minutes} min
            </button>
          ))}
          <button className="min-h-11 rounded-full bg-white/15 px-3 text-xs" onClick={() => onAnswer(item.topic, 'infinite')} type="button">
            Infinite
          </button>
        </div>
      ) : null}
      {interactive ? (
        <div className="mt-3 flex gap-2">
          <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" data-testid="prime-skip" onClick={() => onSkip(item.topic)} type="button">
            Skip
          </button>
          <button className="min-h-11 rounded-full bg-white/10 px-3 text-xs" data-testid="prime-decide" onClick={() => onDecide(item.topic)} type="button">
            Let AI Decide
          </button>
        </div>
      ) : null}
    </article>
  )
}
