import { outlinePx } from '../../../../api/src/modules/prime/core/amplification.ts'
import { renderContouredSigil } from '../../../../api/src/modules/prime/core/svg.ts'

export function PrimeSigilFrame({
  amplification,
  svg,
  width,
  label,
}: {
  amplification?: number
  svg: string
  width: number
  label: string
}) {
  const rendered = amplification ? renderContouredSigil(svg, outlinePx(amplification)) : svg
  const source = rendered.startsWith('data:') ? rendered : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(rendered)}`
  return (
    <figure className="text-white" data-testid="prime-sigil-frame" style={{ width }}>
      <figcaption className="mb-1 text-center text-[10px] uppercase tracking-[0.18em] text-white/70">{label}</figcaption>
      <div
        className="relative aspect-square bg-[rgba(7,11,16,0.72)] p-[18%]"
        style={{ clipPath: 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)' }}
      >
        <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100">
          <polygon fill="none" points="50,2 98,26 98,74 50,98 2,74 2,26" stroke="rgb(186,214,232)" strokeWidth="1.6" />
        </svg>
        <img alt="" className="h-full w-full object-contain" src={source} />
      </div>
    </figure>
  )
}
