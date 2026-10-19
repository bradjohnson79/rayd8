import { rgbCss, type SpectralId } from '../../../../../api/src/modules/prime/core/palette.ts'
import type { PrimePrescription } from '../../../../../api/src/modules/prime/core/prescription.ts'

export function HomunculusStage({
  avatar,
  faceUrl,
}: {
  avatar: 'male' | 'female'
  faceUrl: string | null
}) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <div className="relative h-[68%] w-[28%] max-w-[240px]">
        <img
          alt=""
          className="h-full w-full object-contain"
          src={avatar === 'female' ? '/prime/avatars/female.svg' : '/prime/avatars/male.svg'}
        />
        <div className="absolute left-[39%] top-[7.2%] h-[8.6%] w-[22%] overflow-hidden rounded-[40%]" data-testid="prime-face-receptacle">
          {faceUrl ? <img alt="" className="h-full w-full object-cover" data-testid="prime-face-image" src={faceUrl} /> : null}
        </div>
      </div>
    </div>
  )
}

export function ChargingBorder({
  elapsedMs,
  prescription,
}: {
  elapsedMs: number
  prescription: PrimePrescription
}) {
  if (!prescription.border.enabled) {
    return null
  }
  const pulse = prescription.border.mode === 'dynamic' ? 0.45 + (Math.sin(elapsedMs / 700) + 1) * 0.2 : 0.75
  const color = rgbCss(prescription.border.color as SpectralId)
  return (
    <div
      className="pointer-events-none absolute inset-3 z-30 rounded-[2rem] border"
      style={{ borderColor: color, boxShadow: `inset 0 0 48px ${color}`, opacity: pulse }}
    />
  )
}

export function PerimeterGlyphs({ prescription }: { prescription: PrimePrescription }) {
  if (!prescription.perimeter.enabled) {
    return null
  }
  const marks = ['Sample Sun', 'Sample Life Path', 'Sample Name Number', 'Fixture']
  return (
    <div className="pointer-events-none absolute inset-[7%] z-20">
      {marks.map((mark, index) => (
        <span
          className="absolute text-[10px] uppercase tracking-[0.18em] text-amber-100/80"
          key={mark}
          style={{
            left: index % 2 === 0 ? '4%' : '78%',
            top: index < 2 ? '18%' : '72%',
          }}
        >
          {mark}
        </span>
      ))}
      <p className="absolute bottom-[8%] left-1/2 -translate-x-1/2 text-[10px] text-white/50">
        {prescription.perimeter.sampleLabel}
      </p>
    </div>
  )
}

export function AuroraLayer({ enabled, reducedMotion }: { enabled: boolean; reducedMotion: boolean }) {
  if (!enabled) {
    return <div className="absolute inset-0 bg-[#070b10]" />
  }
  return (
    <div className="absolute inset-0 bg-[#070b10]">
      <div
        className={`absolute -left-[10%] top-[-20%] h-[70%] w-[70%] rounded-full bg-emerald-500/20 blur-3xl ${reducedMotion ? '' : 'animate-pulse'}`}
      />
      <div className="absolute right-[-10%] bottom-[-10%] h-[60%] w-[60%] rounded-full bg-indigo-500/20 blur-3xl" />
    </div>
  )
}
