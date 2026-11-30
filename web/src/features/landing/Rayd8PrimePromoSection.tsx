import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLandingMembership } from './useLandingMembership'
import {
  PRIME_DEMO_VIDEO_URL,
  primeDemoIsAvailable,
  resolvePrimePromoCta,
} from './primePromoCta'

const SESSION_ART = {
  alt: 'RAYD8 Prime session with a personalized figure, an image glyph honeycomb, and Mental, Causal, Physical, and Emotional assumption sigil frames.',
  height: 1186,
  jpeg: '/prime/homepage-visual.jpg',
  webp: '/prime/homepage-visual.webp',
  width: 1600,
}

const HIGHLIGHTS = [
  { icon: 'agent', label: 'Intelligent Prime Agent' },
  { icon: 'glyphs', label: 'Intention-Specific Image Glyphs' },
  { icon: 'sigils', label: 'Personalized Assumption Sigils' },
  { icon: 'appearance', label: 'Personalized Appearance' },
  { icon: 'audio', label: 'Immersive Meditation Audio' },
  { icon: 'controls', label: 'Advanced Session Controls' },
] as const

interface Rayd8PrimePromoSectionProps {
  reducedEffects?: boolean
}

export function Rayd8PrimePromoSection({ reducedEffects = false }: Rayd8PrimePromoSectionProps) {
  const membership = useLandingMembership()
  const cta = resolvePrimePromoCta(membership)
  const demoAvailable = primeDemoIsAvailable()
  const [demoOpen, setDemoOpen] = useState(false)

  return (
    <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8" id="rayd8-prime">
      <div
        className={[
          'mx-auto max-w-7xl overflow-hidden rounded-[2rem] border border-cyan-100/15',
          'bg-[radial-gradient(circle_at_18%_12%,rgba(99,102,241,0.22),transparent_32%),radial-gradient(circle_at_88%_80%,rgba(14,165,233,0.16),transparent_36%),linear-gradient(165deg,#070b16_0%,#05070d_58%,#090814_100%)]',
          'shadow-[0_28px_80px_rgba(0,0,0,0.35)]',
        ].join(' ')}
      >
        <div className="grid gap-8 px-5 py-8 sm:px-8 sm:py-10 lg:grid-cols-2 lg:items-center lg:gap-10 lg:px-12 lg:py-12">
          <div className="order-1 lg:col-start-1 lg:row-start-1">
            <p className="text-[11px] font-medium uppercase tracking-[0.34em] text-amber-100/80">
              Introducing the next evolution
            </p>
            <h2 className="mt-4 text-4xl font-semibold tracking-tight text-white sm:text-5xl">
              RAYD8® PRIME
            </h2>
            <p className="mt-3 text-lg text-cyan-50/90 sm:text-xl">
              Your Intention. Your Energy. Your Experience.
            </p>
            <p className="mt-5 max-w-xl text-sm leading-7 text-slate-300 sm:text-[15px] sm:leading-8">
              Experience a new level of personalization with RAYD8 Prime. Communicate your intentions
              with your intelligent Prime Agent and create a customized RAYD8 session designed around
              your physical, emotional, mental and causal focus.
            </p>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-[15px] sm:leading-8">
              Through intention-specific RAYD8 Image Glyphs, Assumption Sigils, personalized appearance,
              Cymatics and immersive meditation audio, RAYD8 Prime brings together the most advanced
              session configuration capabilities of the RAYD8 system.
            </p>
            <p className="mt-4 max-w-xl text-sm leading-7 text-slate-300 sm:text-[15px] sm:leading-8">
              Choose an AI-guided experience or take complete control of your session through advanced
              manual configuration.
            </p>
          </div>

          <figure className="order-2 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
            <picture>
              <source srcSet={SESSION_ART.webp} type="image/webp" />
              <img
                alt={SESSION_ART.alt}
                className={[
                  'h-auto w-full rounded-[1.5rem] border border-white/10 object-cover',
                  reducedEffects
                    ? ''
                    : 'shadow-[0_24px_70px_rgba(56,189,248,0.16),0_0_40px_rgba(167,139,250,0.12)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
                decoding="async"
                height={SESSION_ART.height}
                loading="lazy"
                src={SESSION_ART.jpeg}
                width={SESSION_ART.width}
              />
            </picture>
          </figure>

          <div className="order-3 lg:col-start-1 lg:row-start-2">
            <ul className="grid gap-3 sm:grid-cols-2">
              {HIGHLIGHTS.map((highlight) => (
                <li
                  className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.04] px-3 py-3 text-sm text-slate-100"
                  key={highlight.label}
                >
                  <HighlightIcon name={highlight.icon} />
                  <span>{highlight.label}</span>
                </li>
              ))}
            </ul>

            <p className="mt-6 text-sm font-medium uppercase tracking-[0.22em] text-amber-100/85">
              Now included with the RAYD8 Amrita Plan
            </p>

            <div className="mt-4 flex flex-col gap-3">
              {cta.disabled ? (
                <button
                  aria-disabled="true"
                  className="inline-flex w-full cursor-wait items-center justify-center rounded-full bg-white/10 px-6 py-3.5 text-sm font-medium text-white/70 lg:w-auto"
                  disabled
                  type="button"
                >
                  {cta.label}
                </button>
              ) : (
                <Link
                  className="inline-flex w-full items-center justify-center rounded-full bg-[linear-gradient(135deg,#f5e6b8,#7dd3fc_42%,#818cf8)] px-6 py-3.5 text-sm font-semibold text-[#07111f] shadow-[0_16px_40px_rgba(56,189,248,0.22)] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-100 lg:w-auto"
                  to={cta.href}
                >
                  {cta.label}
                </Link>
              )}
              {cta.kind !== 'loading' ? (
                <p className="max-w-md text-sm leading-6 text-slate-300">{cta.supporting}</p>
              ) : null}
              {demoAvailable ? (
                <button
                  className="w-fit text-sm text-cyan-100 underline-offset-4 transition hover:text-white hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-100"
                  onClick={() => setDemoOpen(true)}
                  type="button"
                >
                  Watch the RAYD8 Prime Demo
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {demoAvailable && demoOpen ? (
        <PrimeDemoDialog onClose={() => setDemoOpen(false)} url={PRIME_DEMO_VIDEO_URL} />
      ) : null}
    </section>
  )
}

function PrimeDemoDialog({ onClose, url }: { onClose: () => void; url: string }) {
  return (
    <div
      aria-labelledby="prime-demo-title"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 px-4"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onClose()
        }
      }}
      role="dialog"
    >
      <div className="w-full max-w-3xl rounded-[1.5rem] border border-white/15 bg-[#070b16] p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-white" id="prime-demo-title">
            RAYD8 Prime Demo
          </p>
          <button
            autoFocus
            className="rounded-full border border-white/15 px-3 py-1.5 text-sm text-slate-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-100"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <div className="aspect-video overflow-hidden rounded-xl bg-black">
          <iframe
            allow="fullscreen"
            className="h-full w-full"
            src={url}
            title="RAYD8 Prime demonstration"
          />
        </div>
      </div>
    </div>
  )
}

function HighlightIcon({ name }: { name: (typeof HIGHLIGHTS)[number]['icon'] }) {
  const common = {
    'aria-hidden': true as const,
    className: 'h-5 w-5 shrink-0 text-cyan-100',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.6,
    viewBox: '0 0 24 24',
  }

  if (name === 'agent') {
    return (
      <svg {...common}>
        <path d="M12 3a4 4 0 0 1 4 4v1.2a4.8 4.8 0 0 1 2.2 4.1V16a3 3 0 0 1-3 3h-6.4a3 3 0 0 1-3-3v-3.7A4.8 4.8 0 0 1 8 8.2V7a4 4 0 0 1 4-4Z" />
        <path d="M9 12h.01M15 12h.01M9 19v2M15 19v2" />
      </svg>
    )
  }

  if (name === 'glyphs') {
    return (
      <svg {...common}>
        <path d="M12 3 20 7.5v9L12 21 4 16.5v-9L12 3Z" />
        <path d="M12 8v8M8.5 10.2 12 12l3.5-1.8" />
      </svg>
    )
  }

  if (name === 'sigils') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M12 7.5v9M8.2 9.6l7.6 4.8M8.2 14.4l7.6-4.8" />
      </svg>
    )
  }

  if (name === 'appearance') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3" />
        <path d="M6.5 19c.8-2.6 2.8-4 5.5-4s4.7 1.4 5.5 4" />
      </svg>
    )
  }

  if (name === 'audio') {
    return (
      <svg {...common}>
        <path d="M5 10v4h3l4 3V7L8 10H5Z" />
        <path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.2 7.2a6.5 6.5 0 0 1 0 9.6" />
      </svg>
    )
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M4.8 6.2l1.6 1.6M17.6 16.2l1.6 1.6M3.5 12h2.2M18.3 12h2.2M4.8 17.8l1.6-1.6M17.6 7.8l1.6-1.6" />
    </svg>
  )
}
