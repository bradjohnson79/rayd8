import { useEffect, useState } from 'react'
import { outlinePx } from '../../../../api/src/modules/prime/core/amplification.ts'
import { renderContouredSigil } from '../../../../api/src/modules/prime/core/svg.ts'
import { apiBaseUrl } from '../../services/api'

type ArtworkState =
  | { status: 'loading' }
  | { status: 'ready'; src: string }
  | { status: 'unavailable' }

export function PublishedArtwork({
  amplification = 4,
  code,
  getToken,
  label,
}: {
  amplification?: number
  code: string
  getToken: () => Promise<string | null>
  label: string
}) {
  const [state, setState] = useState<ArtworkState>({ status: 'loading' })

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl = ''
    setState({ status: 'loading' })
    void (async () => {
      try {
        const token = await getToken()
        const response = await fetch(`${apiBaseUrl}/v1/prime/sigils/${encodeURIComponent(code)}/artwork`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          signal: controller.signal,
        })
        if (!response.ok) {
          setState({ status: 'unavailable' })
          return
        }
        const type = response.headers.get('content-type') ?? ''
        if (type.includes('svg')) {
          const svg = await response.text()
          if (!svg.includes('<svg')) {
            setState({ status: 'unavailable' })
            return
          }
          setState({
            status: 'ready',
            src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderContouredSigil(svg, outlinePx(amplification)))}`,
          })
          return
        }
        const blob = await response.blob()
        await createImageBitmap(blob).then((bitmap) => bitmap.close())
        objectUrl = URL.createObjectURL(blob)
        setState({ status: 'ready', src: objectUrl })
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return
        }
        setState({ status: 'unavailable' })
      }
    })()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [amplification, code, getToken])

  if (state.status === 'unavailable') {
    return (
      <span className="grid h-full w-full place-items-center px-1 text-center text-[10px] leading-tight text-white/70" data-testid={`prime-artwork-unavailable-${code}`}>
        Artwork unavailable
      </span>
    )
  }
  if (state.status !== 'ready') {
    return <span className="sr-only">Loading {label}</span>
  }
  return <img alt={label} className="h-full w-full object-contain" draggable={false} src={state.src} />
}
