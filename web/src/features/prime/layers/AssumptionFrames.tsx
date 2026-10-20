import { useEffect, useLayoutEffect, useState } from 'react'
import { outlinePx } from '../../../../../api/src/modules/prime/core/amplification.ts'
import { borderPresentation } from '../../../../../api/src/modules/prime/core/borderEffect.ts'
import { rgbCss } from '../../../../../api/src/modules/prime/core/palette.ts'
import { playlistIndex, slotOpacity } from '../../../../../api/src/modules/prime/core/rotation.ts'
import { renderPilotSigil } from '../../../../../api/src/modules/prime/core/catalog.ts'
import { renderContouredSigil } from '../../../../../api/src/modules/prime/core/svg.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const FRAME_CLASS: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'left-[4%] top-[3%]',
  causal: 'right-[4%] top-[3%]',
  physical: 'left-[4%] bottom-[9%]',
  emotional: 'right-[4%] bottom-[9%]',
}

const FRAME_LABEL: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'Mental',
  causal: 'Causal',
  physical: 'Physical',
  emotional: 'Emotional',
}

type Domain = keyof PrimePrescription['playlists']
type Corner = 'tl' | 'tr' | 'bl' | 'br'

const FACE_LINK: Record<Domain, { from: Corner; to: Corner }> = {
  mental: { from: 'br', to: 'tl' },
  causal: { from: 'bl', to: 'tr' },
  physical: { from: 'tr', to: 'bl' },
  emotional: { from: 'tl', to: 'br' },
}

function cornerPoint(rect: DOMRect, stage: DOMRect, corner: Corner, hex: boolean) {
  const x = corner === 'tl' || corner === 'bl' ? rect.left : rect.right
  const y = hex
    ? rect.top + rect.height * (corner === 'tl' || corner === 'tr' ? 0.25 : 0.75)
    : corner === 'tl' || corner === 'tr'
      ? rect.top
      : rect.bottom
  return { x: x - stage.left, y: y - stage.top }
}

function svgUrl(code: string, domain: 'physical' | 'emotional' | 'mental' | 'causal', amplification: number) {
  const rendered = renderPilotSigil({
    publicCode: code,
    name: code,
    domain,
    category: 'session',
    description: 'Session sigil',
    assumptionStatement: 'I am established in this assumption.',
    primaryKeywords: ['assumption'],
    secondaryKeywords: [],
    semanticTags: [],
    synonyms: [],
    relatedCodes: [],
    status: 'published',
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderContouredSigil(rendered.svg, outlinePx(amplification)))}`
}

export function AssumptionFrames({
  elapsedMs,
  faceFrame,
  prescription,
  reducedMotion,
}: {
  elapsedMs: number
  faceFrame: PrimePrescription['homunculus']['faces']['male']['frame']
  prescription: PrimePrescription
  reducedMotion: boolean
}) {
  return (
    <>
      <FaceLinks faceFrame={faceFrame} />
      {(Object.keys(FRAME_CLASS) as Array<keyof PrimePrescription['playlists']>).map((channel) => {
        const playlist = prescription.playlists[channel]
        const item = playlist[playlistIndex(elapsedMs, prescription.rotationSeconds, playlist.length)]
        return (
          <Frame
            amplification={item?.amplification ?? 1}
            code={item?.sigilCode ?? null}
            border={prescription.assumptionFrames}
            domain={channel}
            elapsedMs={elapsedMs}
            key={channel}
            label={FRAME_LABEL[channel]}
            opacity={item ? slotOpacity(elapsedMs, prescription.rotationSeconds) : 1}
            placement={FRAME_CLASS[channel]}
            reducedMotion={reducedMotion}
          />
        )
      })}
    </>
  )
}

function Frame({
  amplification,
  border,
  code,
  domain,
  elapsedMs,
  label,
  opacity,
  placement,
  reducedMotion,
}: {
  amplification: number
  border: PrimePrescription['assumptionFrames']
  code: string | null
  domain: keyof PrimePrescription['playlists']
  elapsedMs: number
  label: string
  opacity: number
  placement: string
  reducedMotion: boolean
}) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    setUrl(code ? svgUrl(code, domain, amplification) : '')
  }, [amplification, code, domain])

  const motion = borderPresentation({
    elapsedMs,
    effect: border.effect,
    pulseMs: border.pulseMs,
    reducedMotion,
  })
  return (
    <figure
      className={`pointer-events-none absolute z-20 w-[max(72px,16%)] ${placement}`}
      data-sigil={code ?? ''}
      data-testid={`prime-frame-${domain}`}
    >
      <figcaption className="mb-[0.35cqw] text-center text-[1.05cqw] uppercase tracking-[0.22em] text-white">
        {label}
      </figcaption>
      <div
        className="relative aspect-square bg-[rgba(7,11,16,0.5)] p-[18%]"
        data-testid={`prime-frame-panel-${domain}`}
        style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}
      >
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100">
          <polygon
            data-testid={`prime-frame-border-${domain}`}
            fill="none"
            points="50,2 98,26 98,74 50,98 2,74 2,26"
            stroke={rgbCss(border.color)}
            strokeDasharray={motion.dashOffset > 0 ? '8 4' : undefined}
            strokeDashoffset={motion.dashOffset * 20}
            strokeOpacity={motion.alpha}
            strokeWidth={border.thickness}
          />
        </svg>
        {url ? (
          <img alt="" className="h-full w-full bg-transparent object-contain" src={url} style={{ opacity }} />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center text-center text-[1cqw] uppercase tracking-[0.16em] text-white/70">
            Empty
          </span>
        )}
      </div>
    </figure>
  )
}

function FaceLinks({ faceFrame }: { faceFrame: PrimePrescription['homunculus']['faces']['male']['frame'] }) {
  const [lines, setLines] = useState<Array<{ domain: Domain; x1: number; y1: number; x2: number; y2: number }>>([])

  useLayoutEffect(() => {
    const stage = document.querySelector('[data-testid="prime-stage"]')
    if (!(stage instanceof HTMLElement)) {
      return
    }

    function measure() {
      const bounds = stage instanceof HTMLElement ? stage.getBoundingClientRect() : null
      const face = document.querySelector('[data-testid="prime-face-receptacle"]')
      if (!bounds || !(face instanceof HTMLElement) || bounds.width === 0) {
        return
      }
      const faceBox = face.getBoundingClientRect()
      const next = (Object.keys(FACE_LINK) as Domain[]).flatMap((domain) => {
        const panel = document.querySelector(`[data-testid="prime-frame-panel-${domain}"]`)
        if (!(panel instanceof HTMLElement)) {
          return []
        }
        const link = FACE_LINK[domain]
        const start = cornerPoint(panel.getBoundingClientRect(), bounds, link.from, true)
        const end = cornerPoint(faceBox, bounds, link.to, false)
        return [{ domain, x1: start.x, y1: start.y, x2: end.x, y2: end.y }]
      })
      setLines(next)
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(stage)
    const face = document.querySelector('[data-testid="prime-face-receptacle"]')
    if (face instanceof HTMLElement) {
      observer.observe(face)
    }
    window.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [faceFrame.left, faceFrame.top, faceFrame.size])

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-[16] h-full w-full" data-testid="prime-face-links">
      {lines.map((line) => (
        <line
          data-testid={`prime-face-link-${line.domain}`}
          key={line.domain}
          stroke="rgba(244,247,251,0.9)"
          strokeLinecap="round"
          strokeWidth="1.25"
          x1={line.x1}
          x2={line.x2}
          y1={line.y1}
          y2={line.y2}
        />
      ))}
    </svg>
  )
}
