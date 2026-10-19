import { useEffect, useState } from 'react'
import { outlinePx } from '../../../../../api/src/modules/prime/core/amplification.ts'
import { playlistIndex, slotOpacity } from '../../../../../api/src/modules/prime/core/rotation.ts'
import { renderPilotSigil } from '../../../../../api/src/modules/prime/core/catalog.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

const FRAME_CLASS: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'left-[7%] top-[10%]',
  causal: 'right-[7%] top-[10%]',
  physical: 'left-[7%] bottom-[12%]',
  emotional: 'right-[7%] bottom-[12%]',
}

const FRAME_LABEL: Record<keyof PrimePrescription['playlists'], string> = {
  mental: 'Mental',
  causal: 'Causal',
  physical: 'Physical',
  emotional: 'Emotional',
}

function svgUrl(code: string, domain: 'physical' | 'emotional' | 'mental' | 'causal') {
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
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered.svg)}`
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
    setUrl(svgUrl(code, domain))
  }, [code, domain])

  const thickness = outlinePx(amplification)

  return (
    <figure className={`absolute z-20 w-[18%] max-w-[140px] ${placement}`}>
      <figcaption className="mb-1 text-center text-[10px] uppercase tracking-[0.22em] text-white/70">
        {label}
      </figcaption>
      <div
        className="aspect-square bg-black/20"
        style={{
          opacity,
          filter: `drop-shadow(0 0 ${thickness}px rgba(255,255,255,0.95))`,
        }}
      >
        {url ? <img alt="" className="h-full w-full object-contain" src={url} /> : null}
      </div>
      <p className="mt-1 text-center text-[10px] text-white/50">{code}</p>
    </figure>
  )
}
