import { useEffect, useRef, useState } from 'react'
import { FACE_OVAL } from '../../../../api/src/modules/prime/core/prescription.ts'
import {
  DEFAULT_CROP,
  dragOffset,
  ellipseInsideImage,
  faceCropGeometry,
  fittedSize,
  offsetLabel,
  outputCanvasSize,
  paintFaceCrop,
  scaleOffsets,
  sliderLimit,
  zoomOnly,
  type CropTransform,
} from './faceCrop'

const ACCEPTED = new Set(['image/jpeg', 'image/png', 'image/webp'])

export type ConfirmedCrop = {
  cropBlob: Blob
  cropUrl: string
  sourceUrl: string
  transform: CropTransform
  viewportWidth: number
  viewportHeight: number
}

async function loadImage(src: string) {
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image()
    element.onload = () => resolve(element)
    element.onerror = () => reject(new Error('Face image failed to load.'))
    element.src = src
  })
  return image
}

async function exportCrop(src: string, viewportWidth: number, viewportHeight: number, transform: CropTransform) {
  const image = await loadImage(src)
  const geometry = faceCropGeometry(viewportWidth, viewportHeight, transform)
  const output = outputCanvasSize(geometry)
  const canvas = document.createElement('canvas')
  canvas.width = output.width
  canvas.height = output.height
  const context = canvas.getContext('2d')
  if (!context) throw new Error('Face crop is unavailable.')
  paintFaceCrop(context, image, geometry)
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('The photo could not be prepared. Try another image.'))), 'image/webp', 0.92)
  })
  return { blob, url: URL.createObjectURL(blob) }
}

async function prepareFaceSource(file: File) {
  if (!ACCEPTED.has(file.type)) throw new Error('Use a JPG, PNG, or WebP photo.')
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const maxEdge = 1600
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    throw new Error('The photo could not be prepared. Try another image.')
  }
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('The photo could not be prepared. Try another image.'))), 'image/jpeg', 0.92)
  })
  return URL.createObjectURL(blob)
}

export function FaceStudio({
  appliedUrl,
  sourceUrl = null,
  pose = null,
  avatar,
  remember = false,
  showAppliedPreview = true,
  savedMessage = '',
  errorMessage = '',
  onApply,
  onAvatar,
  onCroppingChange,
  onRemember,
  onRemove,
}: {
  appliedUrl: string | null
  sourceUrl?: string | null
  pose?: CropTransform | null
  avatar: 'male' | 'female'
  remember?: boolean
  showAppliedPreview?: boolean
  savedMessage?: string
  errorMessage?: string
  onApply: (crop: ConfirmedCrop) => void
  onAvatar: (avatar: 'male' | 'female') => void
  onCroppingChange?: (open: boolean) => void
  onRemember?: (remember: boolean) => void
  onRemove: () => void
}) {
  const [source, setSource] = useState<string | null>(null)
  const [natural, setNatural] = useState({ width: 0, height: 0 })
  const [transform, setTransform] = useState<CropTransform>(DEFAULT_CROP)
  const [box, setBox] = useState({ width: 0, height: 0 })
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const viewRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef(0)
  const pendingUrl = useRef<string | null>(null)
  const pendingOwned = useRef(false)
  const drag = useRef<{ id: number; x: number; y: number; pose: CropTransform } | null>(null)
  const geometry = box.width > 0 ? faceCropGeometry(box.width, box.height || box.width, transform) : null
  const fitted = natural.width > 0 && box.width > 0 ? fittedSize(box.width, natural.width, natural.height) : null
  const uncovered = geometry && natural.width > 0 ? !ellipseInsideImage(geometry, natural.width, natural.height) : false
  const travelEdge = fitted ? Math.max(fitted.width, fitted.height) : 0
  const xLimit = sliderLimit(transform.offsetX, box.width || 320, travelEdge)
  const yLimit = sliderLimit(transform.offsetY, box.height || box.width || 320, travelEdge)
  const confirmed = Boolean(appliedUrl) && !source

  useEffect(() => {
    return () => {
      if (pendingOwned.current && pendingUrl.current) URL.revokeObjectURL(pendingUrl.current)
    }
  }, [])

  useEffect(() => {
    const node = viewRef.current
    if (!node) return
    const measure = () => {
      const next = node.clientWidth
      const previous = viewportRef.current
      viewportRef.current = next
      setBox({ width: next, height: node.clientHeight || next })
      if (previous >= 8 && next >= 8 && previous !== next) {
        setTransform((current) => scaleOffsets(current, previous, next))
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [source])

  useEffect(() => {
    if (!source) return
    let cancel = false
    void loadImage(source).then((image) => {
      if (!cancel) setNatural({ width: image.naturalWidth, height: image.naturalHeight })
    }).catch(() => {
      if (!cancel) setError('The photo could not be prepared. Try another image.')
    })
    return () => {
      cancel = true
    }
  }, [source])

  function releasePending() {
    if (pendingOwned.current && pendingUrl.current && pendingUrl.current !== sourceUrl) URL.revokeObjectURL(pendingUrl.current)
    pendingUrl.current = null
    pendingOwned.current = false
  }

  function beginCrop(url: string, nextPose: CropTransform, owned: boolean) {
    releasePending()
    pendingUrl.current = url
    pendingOwned.current = owned
    setSource(url)
    setTransform(nextPose)
    setError('')
    onCroppingChange?.(true)
  }

  function clearCrop() {
    releasePending()
    setSource(null)
    setNatural({ width: 0, height: 0 })
    setError('')
    if (fileRef.current) fileRef.current.value = ''
    onCroppingChange?.(false)
  }

  function chooseFile(file: File | undefined) {
    if (!file) return
    setError('')
    void prepareFaceSource(file).then((url) => beginCrop(url, DEFAULT_CROP, true)).catch((reason: unknown) => {
      clearCrop()
      setError(reason instanceof Error ? reason.message : 'Use a JPG, PNG, or WebP photo.')
    })
  }

  const privacy = remember
    ? 'Your photo is saved locally on this device and is not sent to the assistant. You can remove it at any time. Saved appearances stay on this browser and are not available on another device.'
    : 'Your photo stays in this browser session and is not sent to the assistant. Saved appearances stay on this browser and are not copied to another device.'

  return (
    <div className="space-y-3">
      {source ? null : (
        <div className="flex gap-2">
          {(['male', 'female'] as const).map((choice) => (
            <button
              aria-pressed={avatar === choice}
              className={`min-h-11 rounded-full px-4 text-xs uppercase tracking-[0.16em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df8ff] ${avatar === choice ? 'bg-white text-black' : 'border border-white/55 bg-white/12 text-white hover:bg-white/20'}`}
              data-testid={`prime-avatar-${choice}`}
              key={choice}
              onClick={() => onAvatar(choice)}
              type="button"
            >
              {choice}
            </button>
          ))}
        </div>
      )}
      {source || confirmed ? null : (
        <button className="min-h-11 rounded-full bg-white px-4 text-xs text-black" data-testid="prime-face-upload" onClick={() => fileRef.current?.click()} type="button">
          Upload Photo
        </button>
      )}
      <label className="sr-only">
        Upload Photo
        <input
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          data-testid="prime-face-file"
          onChange={(event) => chooseFile(event.target.files?.[0])}
          ref={fileRef}
          type="file"
        />
      </label>
      {source ? null : <p className="text-xs text-white" data-testid="prime-face-privacy">{privacy}</p>}
      {confirmed && showAppliedPreview ? (
        <div className="inline-block bg-[repeating-conic-gradient(#d5d5d5_0%_25%,#f7f7f7_0%_50%)] bg-[length:12px_12px] p-2" data-testid="prime-face-checker">
          <img alt="Applied selfie preview" className="h-40 w-auto" data-testid="prime-face-preview" src={appliedUrl ?? undefined} style={{ aspectRatio: `${FACE_OVAL.width} / ${FACE_OVAL.height}` }} />
        </div>
      ) : null}
      {source ? (
        <div
          className="relative aspect-square w-full max-w-sm touch-none overflow-hidden rounded-2xl bg-[repeating-linear-gradient(45deg,#3a2a22_0_8px,#1a120e_8px_16px)]"
          data-offset-x={transform.offsetX}
          data-offset-y={transform.offsetY}
          data-testid="prime-face-cropper"
          data-zoom={transform.zoom}
          onPointerCancel={() => {
            drag.current = null
          }}
          onPointerDown={(event) => {
            try {
              event.currentTarget.setPointerCapture(event.pointerId)
            } catch {
              // Capture is optional. The drag still tracks this pointer.
            }
            drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, pose: transform }
          }}
          onPointerMove={(event) => {
            const start = drag.current
            if (!start || start.id !== event.pointerId) return
            setTransform(dragOffset(start.pose, { x: start.x, y: start.y }, { x: event.clientX, y: event.clientY }))
          }}
          onPointerUp={(event) => {
            if (drag.current?.id === event.pointerId) drag.current = null
          }}
          ref={viewRef}
        >
          {fitted ? (
            <div className="pointer-events-none absolute inset-0 grid place-items-center" style={{ transform: `translate(${transform.offsetX}px, ${transform.offsetY}px)` }}>
              <img
                alt=""
                className="max-w-none"
                data-testid="prime-face-photo"
                draggable={false}
                src={source}
                style={{ width: fitted.width, height: fitted.height, transform: `scale(${transform.zoom})`, transformOrigin: 'center' }}
              />
            </div>
          ) : null}
          {geometry ? (
            <div className="pointer-events-none absolute inset-0 z-10">
              <div
                className="absolute rounded-[50%] border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
                data-testid="prime-face-guide"
                style={{
                  left: geometry.ovalCenterX - geometry.ovalRadiusX,
                  top: geometry.ovalCenterY - geometry.ovalRadiusY,
                  width: geometry.ovalRadiusX * 2,
                  height: geometry.ovalRadiusY * 2,
                }}
              />
            </div>
          ) : null}
        </div>
      ) : null}
      {source ? <p className="text-xs text-white">Drag the photo freely behind the guide. The oval stays still.</p> : null}
      {source && uncovered ? <p className="text-xs text-amber-100" role="status">Part of the frame has no photo. That area stays transparent.</p> : null}
      {source ? (
        <div className="space-y-3">
          <label className="block text-xs text-white">
            Zoom {transform.zoom.toFixed(1)}
            <input aria-label="Zoom" className="mt-1 h-11 w-full" data-testid="prime-face-zoom" max={3} min={1} onChange={(event) => setTransform((current) => zoomOnly(current, Number(event.target.value)))} step={0.1} type="range" value={transform.zoom} />
          </label>
          <label className="block text-xs text-white">
            Horizontal Position {offsetLabel(transform.offsetX, box.width, 'Left', 'Right')}
            <input aria-label="Horizontal Position" className="mt-1 h-11 w-full" data-testid="prime-face-x" max={xLimit} min={-xLimit} onChange={(event) => setTransform((current) => ({ ...current, offsetX: Number(event.target.value) }))} step={1} type="range" value={transform.offsetX} />
          </label>
          <label className="block text-xs text-white">
            Vertical Position {offsetLabel(transform.offsetY, box.height || box.width, 'Up', 'Down')}
            <input aria-label="Vertical Position" className="mt-1 h-11 w-full" data-testid="prime-face-y" max={yLimit} min={-yLimit} onChange={(event) => setTransform((current) => ({ ...current, offsetY: Number(event.target.value) }))} step={1} type="range" value={transform.offsetY} />
          </label>
          <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-4 text-xs text-white" data-testid="prime-face-reset" onClick={() => setTransform(DEFAULT_CROP)} type="button">
            Reset Position
          </button>
        </div>
      ) : null}
      {error || errorMessage ? <p className="text-xs text-amber-200" data-testid="prime-appearance-error" role="alert">{error || errorMessage}</p> : null}
      {savedMessage && !source ? <p className="text-xs text-white/80" data-testid="prime-appearance-saved" role="status">{savedMessage}</p> : null}
      <div className="flex flex-wrap gap-2">
        {source ? (
          <>
            <button
              className="min-h-11 rounded-full bg-white px-4 text-xs text-black disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="prime-face-apply"
              disabled={!source || box.width < 8 || natural.width < 1}
              onClick={() => {
                const node = viewRef.current
                const currentSource = source
                if (!currentSource || !node || node.clientWidth < 8) return
                const nextPose = transform
                const viewportWidth = node.clientWidth
                const viewportHeight = node.clientHeight || node.clientWidth
                void exportCrop(currentSource, viewportWidth, viewportHeight, nextPose)
                  .then(({ blob, url }) => {
                    pendingOwned.current = false
                    onApply({ cropBlob: blob, cropUrl: url, sourceUrl: currentSource, transform: nextPose, viewportWidth, viewportHeight })
                    setSource(null)
                    setNatural({ width: 0, height: 0 })
                    if (fileRef.current) fileRef.current.value = ''
                    onCroppingChange?.(false)
                  })
                  .catch(() => setError('The photo could not be prepared. Try another image.'))
              }}
              type="button"
            >
              Confirm Crop
            </button>
            <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-4 text-xs text-white" data-testid="prime-face-cancel" onClick={clearCrop} type="button">
              Cancel
            </button>
          </>
        ) : null}
        {confirmed ? (
          <>
            <button
              className="min-h-11 rounded-full border border-white/55 bg-white/12 px-4 text-xs text-white disabled:cursor-not-allowed disabled:opacity-60"
              data-testid="prime-face-recrop"
              disabled={!sourceUrl}
              onClick={() => {
                if (!sourceUrl) return
                beginCrop(sourceUrl, pose ?? DEFAULT_CROP, false)
              }}
              title={sourceUrl ? 'Open the saved photograph in the cropper' : 'The original photograph is not available.'}
              type="button"
            >
              Adjust Crop
            </button>
            <button className="min-h-11 rounded-full border border-white/55 bg-white/12 px-4 text-xs text-white" data-testid="prime-face-replace" onClick={() => fileRef.current?.click()} type="button">
              Replace Photo
            </button>
            <button
              className="min-h-11 rounded-full border border-white/55 bg-white/12 px-4 text-xs text-white"
              data-testid="prime-face-remove"
              onClick={() => {
                clearCrop()
                onRemove()
              }}
              type="button"
            >
              Remove Photo
            </button>
          </>
        ) : null}
      </div>
      {source ? null : (
        <label className="flex min-h-11 items-start gap-2 text-xs">
            <input
              checked={remember}
              className="mt-1 h-11 w-11 shrink-0"
              data-testid="prime-remember-appearance"
              onChange={(event) => onRemember?.(event.target.checked)}
              type="checkbox"
            />
            <span>
              <span className="block">Remember My Appearance</span>
              <span className="mt-1 block text-white/75">Save your face and appearance preferences on this device so they're ready for your next RAYD8 Prime session.</span>
          </span>
        </label>
      )}
    </div>
  )
}
