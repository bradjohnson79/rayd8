import { useEffect, useState } from 'react'
import { outlinePx } from '../../../../../api/src/modules/prime/core/amplification.ts'
import { playlistIndex, slotOpacity } from '../../../../../api/src/modules/prime/core/rotation.ts'
import { renderPilotSigil } from '../../../../../api/src/modules/prime/core/catalog.ts'
import { renderContouredSigil } from '../../../../../api/src/modules/prime/core/svg.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const FRAME_CLASS: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'left-[3%] top-[8%] max-md:left-2 max-md:top-16',
  causal: 'right-[3%] top-[8%] max-md:right-2 max-md:top-16',
  physical: 'left-[3%] bottom-[12%] max-md:left-2 max-md:bottom-20',
  emotional: 'right-[3%] bottom-[12%] max-md:right-2 max-md:bottom-20',
}

const FRAME_LABEL: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'Mental',
  causal: 'Causal',
  physical: 'Physical',
  emotional: 'Emotional',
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
  prescription,
}: {
  elapsedMs: number
  prescription: PrimePrescription
}) {
  return (
    <>
      {(Object.keys(FRAME_CLASS) as Array<keyof PrimePrescription['playlists']>).map((channel) => {
        const playlist = prescription.playlists[channel]
        const index = playlistIndex(elapsedMs, prescription.rotationSeconds, playlist.length)
        const item = playlist[index]
        if (!item) {
          return null
        }
        return (
          <Frame
            amplification={item.amplification}
            code={item.sigilCode}
            domain={channel}
            key={channel}
            label={FRAME_LABEL[channel]}
            opacity={slotOpacity(elapsedMs, prescription.rotationSeconds)}
            placement={FRAME_CLASS[channel]}
          />
        )
      })}
    </>
  )
}

function Frame({
  amplification,
  code,
  domain,
  label,
  opacity,
  placement,
}: {
  amplification: number
  code: string
  domain: keyof PrimePrescription['playlists']
  label: string
  opacity: number
  placement: string
}) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    setUrl(svgUrl(code, domain, amplification))
  }, [amplification, code, domain])

  return (
    <figure className={`pointer-events-none absolute z-20 w-[min(20%,11.5rem)] max-md:w-[30%] ${placement}`} data-sigil={code} data-testid={`prime-frame-${domain}`}>
      <figcaption className="mb-1 text-center text-[10px] uppercase tracking-[0.22em] text-white/80">
        {label}
      </figcaption>
      <div
        className="aspect-square border border-white/75 bg-transparent shadow-[0_0_16px_rgba(214,226,255,0.45)]"
        style={{ opacity }}
      >
        {url ? <img alt="" className="h-full w-full bg-transparent object-contain" src={url} /> : null}
      </div>
    </figure>
  )
}
