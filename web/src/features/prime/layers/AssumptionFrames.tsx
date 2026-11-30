import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { outlinePx } from '../../../../../api/src/modules/prime/core/amplification.ts'
import { rasterStrokeReview } from '../../../../../api/src/modules/prime/core/alphaContour.ts'
import { borderPresentation } from '../../../../../api/src/modules/prime/core/borderEffect.ts'
import { rgbCss } from '../../../../../api/src/modules/prime/core/palette.ts'
import { playlistIndex, slotOpacity } from '../../../../../api/src/modules/prime/core/rotation.ts'
import { renderContouredSigil, universalStrokeUnits } from '../../../../../api/src/modules/prime/core/svg.ts'
import { assumptionFrameRequest, assumptionSigilCacheKey, artworkHash, recallArtwork, rememberArtwork } from '../../../../../api/src/modules/prime/core/artworkSeparation.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'
import { apiBaseUrl } from '../../../services/api'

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

function RasterArtwork({
  amplification,
  code,
  getToken,
  opacity,
}: {
  amplification: number
  code: string
  getToken?: () => Promise<string | null>
  opacity: number
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [svg, setSvg] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let cancel = false
    setUnavailable(false)
    const request = assumptionFrameRequest(code)
    const sigilCode = request.code
    if (!sigilCode) {
      setUnavailable(true)
      return
    }
    void (async () => {
      try {
        const token = getToken ? await getToken() : null
        const response = await fetch(`${apiBaseUrl}/v1/prime/sigils/${encodeURIComponent(sigilCode)}/artwork`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        })
        if (!response.ok || cancel) {
          if (!cancel) setUnavailable(true)
          return
        }
        const type = response.headers.get('content-type') ?? ''
        if (type.includes('svg')) {
          const text = await response.text()
          if (!text.includes('<svg') || cancel) {
            if (!cancel) setUnavailable(true)
            return
          }
          const version = Number(response.headers.get('x-rayd8-artwork-version') ?? 0)
          const cacheKey = assumptionSigilCacheKey(sigilCode, Number.isFinite(version) ? version : 0, artworkHash(text))
          rememberArtwork({ kind: 'assumption-sigil', key: cacheKey, assetId: sigilCode })
          if (recallArtwork('rayd8-image-glyph', cacheKey)) {
            setUnavailable(true)
            return
          }
          setSvg(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderContouredSigil(text, outlinePx(amplification)))}`)
          return
        }
        const blob = await response.blob()
        const bitmap = await createImageBitmap(blob)
        const canvas = canvasRef.current
        if (!canvas || cancel) {
          bitmap.close()
          return
        }
        const size = 256
        canvas.width = size
        canvas.height = size
        const context = canvas.getContext('2d')
        if (!context) {
          bitmap.close()
          setUnavailable(true)
          return
        }
        context.clearRect(0, 0, size, size)
        context.drawImage(bitmap, 0, 0, size, size)
        bitmap.close()
        const image = context.getImageData(0, 0, size, size)
        const review = rasterStrokeReview(image.data, size, universalStrokeUnits(amplification))
        canvas.dataset.strokeReview = review.review ? 'legacy-raster' : 'matched'
        context.putImageData(image, 0, 0)
      } catch {
        if (!cancel) setUnavailable(true)
      }
    })()
    return () => {
      cancel = true
    }
  }, [amplification, code, getToken])

  if (unavailable) {
    return (
      <span className="absolute inset-0 flex items-center justify-center px-2 text-center text-[1cqw] uppercase tracking-[0.12em] text-white/70" data-testid={`prime-artwork-unavailable-${code}`}>
        Artwork unavailable
      </span>
    )
  }
  if (svg) {
    return <img alt="" className="h-full w-full bg-transparent object-contain" src={svg} style={{ opacity }} />
  }
  return <canvas className="h-full w-full bg-transparent" ref={canvasRef} style={{ opacity }} />
}

export function AssumptionFrames({
  elapsedMs,
  faceFrame,
  getToken,
  prescription,
  reducedMotion,
}: {
  elapsedMs: number
  faceFrame: PrimePrescription['homunculus']['faces']['male']['frame']
  getToken?: () => Promise<string | null>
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
            getToken={getToken}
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
  getToken,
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
  getToken?: () => Promise<string | null>
  label: string
  opacity: number
  placement: string
  reducedMotion: boolean
}) {
  const motion = borderPresentation({
    elapsedMs,
    effect: border.effect,
    pulseMs: border.pulseMs,
    reducedMotion,
  })
  return (
    <figure
      className={`pointer-events-none absolute z-20 w-[max(72px,16%)] ${placement}`}
      data-artwork-kind="assumption-sigil"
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
        {code ? (
          <RasterArtwork amplification={amplification} code={code} getToken={getToken} opacity={opacity} />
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
