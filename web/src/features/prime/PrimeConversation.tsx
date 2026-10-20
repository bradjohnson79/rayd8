import { useRef, useState } from 'react'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import type { GuideTopic } from './PrimeComposer'

export type TranscriptItem =
  | { id: string; kind: 'welcome' }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'note'; text: string }
  | { id: string; kind: 'question'; topic: GuideTopic; status: 'active' | 'done'; value?: string }
  | { id: string; kind: 'proposal'; prescription: PrimePrescription; explanation: string; gaps: string[] }

const APPROACHES = [
  ['surface', 'Surface Charging'],
  ['deep', 'Deep Cleansing'],
  ['balanced', 'Balanced Session'],
  ['prime-decide', 'Let Prime Decide'],
] as const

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
}) {
  const [text, setText] = useState('')
  const field = useRef<HTMLTextAreaElement>(null)

  return (
    <section className={`flex flex-col rounded-3xl border border-white/10 bg-white/[0.03] ${compact ? '' : 'min-h-[32rem]'}`} data-testid={compact ? 'prime-transcript' : 'prime-agent'}>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
        {items.map((item) => {
          if (item.kind === 'welcome') {
            return (
              <article className="rounded-3xl border border-white/15 bg-[#070b10] p-5" data-testid="prime-welcome" key={item.id}>
                <h2 className="text-xl font-semibold">Welcome to RAYD8 Prime!</h2>
                <p className="mt-3 text-sm leading-6 text-white/80">
                  I'm your Prime Agent, and I'm here to help you create and configure your personalized RAYD8 Prime Session.
                </p>
                <p className="mt-3 text-sm leading-6 text-white/80">
                  I can customize your Session Visualizer, including the RAYD8 image glyphs, Assumption Sigils, colors, amplification effects, Cymatics, audio, and other visual settings based on your intentions.
                </p>
                <p className="mt-3 text-sm font-medium">What would you like to focus on for your RAYD8 Prime Session?</p>
                <p className="mt-2 text-sm leading-6 text-white/70">
                  You can describe what you're experiencing, what you'd like to cultivate, or what you'd like your session to emphasize.
                </p>
                <p className="mt-2 text-sm text-white/70">Or choose one of the options below to get started.</p>
                {interactive ? (
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <button className="rounded-2xl border border-white/15 p-4 text-left" data-testid="prime-guide" onClick={onGuide} type="button">
                      <span className="block text-sm font-semibold">Guide Me</span>
                      <span className="mt-1 block text-xs leading-5 text-white/70">
                        I'll ask you a few simple questions and configure your RAYD8 Prime Session based on your answers.
                      </span>
                    </button>
                    <button className="rounded-2xl border border-white/15 p-4 text-left" data-testid="prime-surprise" onClick={onSurprise} type="button">
                      <span className="block text-sm font-semibold">Surprise Me</span>
                      <span className="mt-1 block text-xs leading-5 text-white/70">
                        I'll create a randomized RAYD8 Prime Session, choosing the visualizer settings and supported effects for you.
                      </span>
                    </button>
                  </div>
                ) : null}
              </article>
            )
          }
          if (item.kind === 'user') {
            return (
              <p className="ml-8 rounded-2xl bg-white/10 p-3 text-sm" key={item.id}>
                {item.text}
              </p>
            )
          }
          if (item.kind === 'note') {
            return (
              <p className="rounded-2xl bg-white/5 p-3 text-sm text-white/80" key={item.id}>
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
          return (
            <article className="rounded-3xl border border-white/15 p-4 text-sm" data-testid="prime-proposal" key={item.id}>
              <h2 className="text-base font-semibold">{item.prescription.sessionName}</h2>
              <p className="mt-2 text-white/75">{item.explanation}</p>
              <ul className="mt-3 space-y-1 text-white/80">
                <li>Intention: {item.prescription.intention || 'Balanced default'}</li>
                <li>Approach: {item.prescription.approach}</li>
                <li>Duration: {item.prescription.durationMinutes} minutes</li>
                <li>Glyphs: {item.prescription.hexGrid.glyphSet}, every {item.prescription.hexGrid.glyphIntervalMs / 1000} seconds</li>
                <li>Physical: {item.prescription.playlists.physical.map((entry) => entry.sigilCode).join(', ')}</li>
                <li>Emotional: {item.prescription.playlists.emotional.map((entry) => entry.sigilCode).join(', ')}</li>
                <li>Mental: {item.prescription.playlists.mental.map((entry) => entry.sigilCode).join(', ')}</li>
                <li>Causal: {item.prescription.playlists.causal.map((entry) => entry.sigilCode).join(', ')}</li>
                <li>Amplification: {item.prescription.playlists.physical[0]?.amplification ?? 4}. Rotation: {item.prescription.rotationSeconds}s</li>
                <li>Fibonacci: opacity {item.prescription.fibonacciFlow.opacity}, sequence {item.prescription.fibonacciFlow.sequence}</li>
                <li>Cymatics: {item.prescription.cymatics.formula}, opacity {item.prescription.cymatics.opacity.toFixed(2)}</li>
                <li>Audio: {item.prescription.audio.audioMode}, gain {item.prescription.audio.cymaticGain.toFixed(2)}</li>
                <li>Figure: {item.prescription.homunculus.avatar}, aura {item.prescription.homunculus.aura.color} at {item.prescription.homunculus.aura.intensity.toFixed(2)}</li>
                <li>Border: {item.prescription.hexGrid.borderEffect.effect}, {item.prescription.hexGrid.borderEffect.color}</li>
                {item.prescription.randomSeed ? <li>Seed: {item.prescription.randomSeed}</li> : null}
              </ul>
              {item.gaps.map((gap) => (
                <p className="mt-2 text-xs text-white/50" key={gap}>
                  {gap}
                </p>
              ))}
              {interactive ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="rounded-full bg-white/10 px-3 py-1" onClick={() => field.current?.focus()} type="button">
                    Adjust Session
                  </button>
                  <button className="rounded-full bg-white px-3 py-1 text-black" data-testid="prime-apply" onClick={onApply} type="button">
                    Apply Session
                  </button>
                  <button className="rounded-full bg-white/10 px-3 py-1" data-testid="prime-enter" disabled={!canEnter} onClick={onEnter} type="button">
                    Enter Prime Session
                  </button>
                </div>
              ) : null}
              {confirmReplace ? (
                <div className="mt-3 space-y-2">
                  <p>This replaces manual changes that have not been applied.</p>
                  <div className="flex flex-wrap gap-2">
                    <button className="rounded-full bg-white px-3 py-1 text-black" onClick={onReplace} type="button">
                      Replace draft
                    </button>
                    <button className="rounded-full bg-white/10 px-3 py-1" onClick={onKeep} type="button">
                      Keep current draft
                    </button>
                  </div>
                </div>
              ) : null}
            </article>
          )
        })}
      </div>
      {interactive ? (
        <form
          className="border-t border-white/10 p-3"
          onSubmit={(event) => {
            event.preventDefault()
            const value = text.trim()
            if (!value || busy) return
            setText('')
            onSend(value)
          }}
        >
          <label className="block text-xs text-white/60">
            Message
            <textarea
              className="mt-1 h-20 w-full rounded-2xl bg-white/10 p-3 text-sm text-white"
              data-testid="prime-chat-input"
              onChange={(event) => setText(event.target.value)}
              ref={field}
              value={text}
            />
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="rounded-full bg-white px-3 py-1 text-xs text-black" disabled={busy || text.trim().length < 3} type="submit">
              Send
            </button>
            <button
              className="rounded-full bg-white/10 px-3 py-1 text-xs"
              data-testid="prime-create-session"
              onClick={onCreate}
              type="button"
            >
              Create My RAYD8 Prime Session
            </button>
          </div>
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
            ? 'Which audio do you want?'
            : item.topic === 'duration'
              ? 'How long should the session run?'
              : `What ${item.topic} focus should the session hold?`
  return (
    <article className="rounded-3xl border border-white/15 p-4" data-testid={interactive ? 'prime-question' : `prime-question-${item.topic}`}>
      <h2 className="text-base capitalize">{item.topic}</h2>
      <p className="mt-1 text-sm text-white/70">{item.value ?? prompt}</p>
      {interactive && item.topic === 'approach' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {APPROACHES.map(([id, label]) => (
            <button className="rounded-full bg-white/10 px-3 py-1 text-sm" key={id} onClick={() => onAnswer(item.topic, id)} type="button">
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && item.topic === 'approach' ? (
        <p className="mt-2 text-xs text-white/50">
          Surface Charging is quicker and more varied. Deep Cleansing is slower and quieter. Balanced Session mixes the two. Let Prime Decide chooses from what you have said. These are composition styles.
        </p>
      ) : null}
      {interactive && (item.topic === 'intention' || item.topic === 'physical' || item.topic === 'emotional' || item.topic === 'mental' || item.topic === 'causal') ? (
        <div className="mt-3 flex gap-2">
          <input className="flex-1 rounded-2xl bg-white/10 p-2 text-sm" onChange={(event) => setValue(event.target.value)} value={value} />
          <button className="rounded-full bg-white px-3 py-1 text-xs text-black" disabled={value.trim().length < 2} onClick={() => onAnswer(item.topic, value.trim())} type="button">
            Continue
          </button>
        </div>
      ) : null}
      {interactive && item.topic === 'intensity' ? (
        <div className="mt-3 flex gap-2">
          {[
            ['3', 'Gentle'],
            ['4', 'Moderate'],
            ['6', 'Strong'],
          ].map(([id, label]) => (
            <button className="rounded-full bg-white/10 px-3 py-1 text-sm" key={id} onClick={() => onAnswer(item.topic, id)} type="button">
              {label}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && item.topic === 'audio' ? (
        <div className="mt-3 flex gap-2">
          {['cymatics', 'music', 'both'].map((mode) => (
            <button className="rounded-full bg-white/10 px-3 py-1 text-sm" key={mode} onClick={() => onAnswer(item.topic, mode)} type="button">
              {mode}
            </button>
          ))}
        </div>
      ) : null}
      {interactive && item.topic === 'duration' ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {[15, 30, 45, 60, 90].map((minutes) => (
            <button className="rounded-full bg-white/10 px-3 py-1 text-sm" key={minutes} onClick={() => onAnswer(item.topic, String(minutes))} type="button">
              {minutes} min
            </button>
          ))}
        </div>
      ) : null}
      {interactive ? (
        <div className="mt-3 flex gap-2">
          <button className="rounded-full bg-white/10 px-3 py-1 text-xs" data-testid="prime-skip" onClick={() => onSkip(item.topic)} type="button">
            Skip
          </button>
          <button className="rounded-full bg-white/10 px-3 py-1 text-xs" data-testid="prime-decide" onClick={() => onDecide(item.topic)} type="button">
            Let AI Decide
          </button>
        </div>
      ) : null}
    </article>
  )
}
