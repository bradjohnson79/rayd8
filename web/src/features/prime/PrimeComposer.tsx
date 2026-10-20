import type { ReactNode } from 'react'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'

export const GUIDE_TOPICS = [
  'intention',
  'approach',
  'physical',
  'emotional',
  'mental',
  'causal',
  'intensity',
  'audio',
  'duration',
] as const

export type GuideTopic = (typeof GUIDE_TOPICS)[number]

export interface ComposerAnswers {
  intention: string
  approach: PrimePrescription['approach'] | null
  physical: string
  emotional: string
  mental: string
  causal: string
  intensity: number | null
  audioMode: PrimePrescription['audio']['audioMode'] | null
  durationMinutes: number | null
  skipped: GuideTopic[]
}

export function emptyAnswers(): ComposerAnswers {
  return {
    intention: '',
    approach: null,
    physical: '',
    emotional: '',
    mental: '',
    causal: '',
    intensity: null,
    audioMode: null,
    durationMinutes: null,
    skipped: [],
  }
}

export function topicAnswered(answers: ComposerAnswers, topic: GuideTopic) {
  if (answers.skipped.includes(topic)) return true
  if (topic === 'intention') return answers.intention.trim().length > 0
  if (topic === 'approach') return answers.approach !== null
  if (topic === 'physical') return answers.physical.trim().length > 0
  if (topic === 'emotional') return answers.emotional.trim().length > 0
  if (topic === 'mental') return answers.mental.trim().length > 0
  if (topic === 'causal') return answers.causal.trim().length > 0
  if (topic === 'intensity') return answers.intensity !== null
  if (topic === 'audio') return answers.audioMode !== null
  return answers.durationMinutes !== null
}

export function nextTopic(answers: ComposerAnswers) {
  return GUIDE_TOPICS.find((topic) => !topicAnswered(answers, topic)) ?? null
}

export function PrimeComposer({
  chat,
  manual,
  manualOpen,
  onManual,
  ready,
  onEnter,
}: {
  chat: ReactNode
  manual: ReactNode
  manualOpen: boolean
  onManual: (open: boolean) => void
  ready: boolean
  onEnter: () => void
}) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-6 px-4 py-8 text-white" data-testid="prime-composer">
      <header className="text-center">
        <p className="text-xs uppercase tracking-[0.28em] text-white/50">RAYD8 Prime</p>
        <h1 className="mt-2 text-3xl font-semibold">Prime Agent</h1>
      </header>
      {chat}
      <section className="rounded-3xl border border-white/10">
        <button
          aria-expanded={manualOpen}
          className="w-full px-4 py-3 text-left text-sm"
          data-testid="prime-manual-toggle"
          onClick={() => onManual(!manualOpen)}
          type="button"
        >
          Manual Configuration
        </button>
        {manualOpen ? <div className="border-t border-white/10 p-4">{manual}</div> : null}
      </section>
      {ready ? (
        <button className="rounded-full bg-white px-4 py-2 text-sm text-black" data-testid="prime-enter" onClick={onEnter} type="button">
          Enter Prime Session
        </button>
      ) : null}
    </div>
  )
}
