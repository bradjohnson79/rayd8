import type { ReactNode } from 'react'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { AuroraLayer } from './layers/StageChrome'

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
  durationInfinite?: boolean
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
  return answers.durationMinutes !== null || answers.durationInfinite === true
}

export function nextTopic(answers: ComposerAnswers) {
  return GUIDE_TOPICS.find((topic) => !topicAnswered(answers, topic)) ?? null
}

export function PrimeComposer({
  appearance,
  chat,
  manual,
  manualOpen,
  onManual,
  reducedMotion,
}: {
  appearance: ReactNode
  chat: ReactNode
  manual: ReactNode
  manualOpen: boolean
  onManual: (open: boolean) => void
  reducedMotion: boolean
}) {
  return (
    <div className="relative min-h-full overflow-x-hidden text-white">
      <div className="pointer-events-none absolute inset-0">
        <AuroraLayer enabled reducedMotion={reducedMotion} />
      </div>
      <div className="relative mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6" data-testid="prime-composer">
        <header className="text-center">
          <p className="text-xs uppercase tracking-[0.28em] text-white/60">RAYD8 Prime</p>
        </header>
        {appearance}
        {chat}
        <section className="rounded-3xl border border-white/15 bg-black/35 backdrop-blur-sm">
          <button
            aria-expanded={manualOpen}
            className="w-full px-4 py-3 text-left"
            data-testid="prime-manual-toggle"
            onClick={() => onManual(!manualOpen)}
            type="button"
          >
            <span className="block text-sm font-semibold">Manual Configuration</span>
            <span className="mt-1 block text-xs text-white/70">Prefer to customize everything yourself? Open the advanced controls.</span>
          </button>
          {manualOpen ? <div className="border-t border-white/10 p-4">{manual}</div> : null}
        </section>
      </div>
    </div>
  )
}
