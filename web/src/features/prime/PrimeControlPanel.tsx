import { useEffect, useState, type ReactNode } from 'react'
import { PublishedArtwork } from './PublishedArtwork'
import { publishedPilotSigils } from '../../../../api/src/modules/prime/core/catalog.ts'
import { outlinePx } from '../../../../api/src/modules/prime/core/amplification.ts'
import { musicGainToPercent, percentToMusicGain, playbackChoice, withPlaybackChoice } from '../../../../api/src/modules/prime/core/playerControls.ts'
import { MusicLibrary, PLAYBACK_CHOICES } from './MusicLibrary'
import { CYMATIC_TEMPOS, FREQUENCY_FORMULAS } from '../../../../api/src/modules/prime/core/audio.ts'
import { ATMOSPHERE_PALETTES, ATMOSPHERE_IDS, SPECTRAL_IDS } from '../../../../api/src/modules/prime/core/palette.ts'
import { createDefaultPrescription, faceFrameHeight, type PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { ASSUMPTION_PRESETS } from '../../../../api/src/modules/prime/core/presets.ts'
import { PRIME_CELLULAR_FLOW_ENABLED } from '../../../../api/src/modules/prime/core/cellularFlow.ts'
import { glyphBreathScale } from '../../../../api/src/modules/prime/core/glyphMotion.ts'
import { IMAGE_GLYPH_INDEX, imageGlyphName, type GlyphFocus } from '../../../../api/src/modules/prime/core/imageGlyphIndex.ts'
import { amritaGlyphUrl } from './amritaGlyphs'
import { FaceStudio, type ConfirmedCrop } from './FaceStudio'
import type { CropTransform } from './faceCrop'

const CHANNELS = ['physical', 'emotional', 'mental', 'causal'] as const
const DURATION_PRESETS = [15, 30, 45, 60, 90] as const
const DEMONSTRATION_PRESETS = ['PRESET-VITALITY', 'PRESET-RADIANCE', 'PRESET-MASTERY']

type Channel = (typeof CHANNELS)[number]

export interface SavedSessionSummary {
  id: string
  name: string
  warnings: string[]
}

export interface PublishedSigil {
  publicCode: string
  name: string
  description: string
  domain: string
  category: string
  keywords: string[]
}

function DrawerIcon({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24">
      <rect height="16" rx="2" stroke="currentColor" strokeWidth="1.5" width="18" x="3" y="4" />
      <path d={open ? 'M4 5h8v14H4z' : 'M4 5h4.5v14H4z'} fill="currentColor" />
      {open ? null : (
        <path d="M12 9h6M12 12h6M12 15h4" stroke="currentColor" strokeLinecap="round" strokeWidth="1.5" />
      )}
    </svg>
  )
}

export function PrimeControlPanel({
  open,
  onToggle,
  draft,
  onDraft,
  onApply,
  onDiscard,
  dirty,
  notice,
  onSave,
  saved,
  onLoad,
  onFaceApplied,
  onFaceRemoved,
  onVisibility,
  onAvatar,
  faceUrl,
  sourceUrl = null,
  pose = null,
  remember = false,
  savedMessage = '',
  errorMessage = '',
  onRemember,
  searchSigils,
  getToken,
  onPreview,
  onStopPreview,
  previewId,
  embedded = false,
  includeAppearance = true,
}: {
  open: boolean
  onToggle: () => void
  draft: PrimePrescription
  onDraft: (recipe: PrimePrescription) => void
  onApply: () => void
  onDiscard: () => void
  dirty: boolean
  notice: string
  onSave: () => void
  saved: SavedSessionSummary[]
  onLoad: (id: string) => void
  onFaceApplied: (value: ConfirmedCrop) => void
  onFaceRemoved: () => void
  onVisibility: (patch: { showFace?: boolean; showBody?: boolean }) => void
  onAvatar: (avatar: 'male' | 'female') => void
  faceUrl: string | null
  sourceUrl?: string | null
  pose?: CropTransform | null
  remember?: boolean
  savedMessage?: string
  errorMessage?: string
  onRemember?: (remember: boolean) => void
  searchSigils: (query: string, domain: Channel) => Promise<PublishedSigil[]>
  getToken: () => Promise<string | null>
  onPreview: (musicId: string) => void
  onStopPreview: () => void
  previewId: string | null
  embedded?: boolean
  includeAppearance?: boolean
}) {
  const body = (
        <div className={embedded ? 'text-sm text-white' : 'absolute inset-y-0 left-0 z-40 w-[min(100%,22rem)] overflow-y-auto border-r border-white/10 bg-[#070b10]/95 p-4 pt-16 text-sm text-white md:static md:h-full md:shrink-0'}>
          <h1 className="text-xs uppercase tracking-[0.22em] text-white/60">Prime</h1>
          <p className="mt-2 text-xs text-white/70" role="status">
            {notice}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button className="rounded-full bg-white px-3 py-1 text-xs text-black focus-visible:outline focus-visible:outline-2" disabled={!dirty} onClick={onApply} type="button">
              Apply
            </button>
            <button className="rounded-full bg-white/10 px-3 py-1 text-xs focus-visible:outline focus-visible:outline-2" disabled={!dirty} onClick={onDiscard} type="button">
              Discard
            </button>
            <button className="rounded-full bg-white/10 px-3 py-1 text-xs focus-visible:outline focus-visible:outline-2" onClick={onSave} type="button">
              {notice.startsWith('Session saved') && !dirty ? 'Saved' : 'Save'}
            </button>
          </div>
          {includeAppearance ? (
            <Group open title="Your Appearance">
              <HomunculusSection
                draft={draft}
                errorMessage={errorMessage}
                faceUrl={faceUrl}
                onAvatar={onAvatar}
                onFaceApplied={onFaceApplied}
                onFaceRemoved={onFaceRemoved}
                onRemember={onRemember}
                onVisibility={onVisibility}
                pose={pose}
                remember={remember}
                savedMessage={savedMessage}
                sourceUrl={sourceUrl}
              />
            </Group>
          ) : null}
          <Group title="Session Settings">
            <SessionSection draft={draft} onDraft={onDraft} onLoad={onLoad} saved={saved} />
          </Group>
          <Group title="Assumption Sigils">
            {CHANNELS.map((channel) => (
              <ChannelSection channel={channel} draft={draft} getToken={getToken} key={channel} onDraft={onDraft} searchSigils={searchSigils} />
            ))}
          </Group>
          <Group title="Visual Effects">
            <HoneycombSection draft={draft} onDraft={onDraft} />
            <StageMixSection draft={draft} onDraft={onDraft} part="visual" />
          </Group>
          <Group title="Music">
            <StageMixSection draft={draft} onDraft={onDraft} onPreview={onPreview} onStopPreview={onStopPreview} part="music" previewId={previewId} />
          </Group>
          <Group title="Review">
            <ReviewSection draft={draft} searchSigils={searchSigils} />
          </Group>
        </div>
  )
  if (embedded) {
    return body
  }
  return (
    <>
      {open ? (
      <button
        aria-expanded={open}
        aria-label="Hide panel"
        className="absolute left-3 top-3 z-50 grid h-9 w-9 place-items-center rounded-full border border-white/20 bg-black/70 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        onClick={onToggle}
        type="button"
      >
        <DrawerIcon open={open} />
      </button>
      ) : null}
      {open ? body : null}
    </>
  )
}

function SessionSection({
  draft,
  onDraft,
  saved,
  onLoad,
}: {
  draft: PrimePrescription
  onDraft: (recipe: PrimePrescription) => void
  saved: SavedSessionSummary[]
  onLoad: (id: string) => void
}) {
  const custom = !draft.durationInfinite && !DURATION_PRESETS.includes(draft.durationMinutes as (typeof DURATION_PRESETS)[number])
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-xs uppercase tracking-[0.18em] text-white/60">Session</h2>
      <label className="block text-xs">
        Session name
        <input
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          maxLength={80}
          onChange={(event) => onDraft({ ...draft, sessionName: event.target.value || 'Prime session' })}
          value={draft.sessionName}
        />
      </label>
      <label className="block text-xs">
        Intention
        <textarea
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          maxLength={280}
          onChange={(event) => onDraft({ ...draft, intention: event.target.value })}
          value={draft.intention}
        />
      </label>
      <label className="block text-xs">
        Duration
        <select
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          data-testid="prime-duration-select"
          onChange={(event) => {
            if (event.target.value === 'infinite') {
              onDraft({ ...draft, durationInfinite: true })
              return
            }
            if (event.target.value === 'custom') {
              onDraft({ ...draft, durationInfinite: false, durationMinutes: 20 })
              return
            }
            onDraft({ ...draft, durationInfinite: false, durationMinutes: Number(event.target.value) })
          }}
          value={draft.durationInfinite ? 'infinite' : custom ? 'custom' : String(draft.durationMinutes)}
        >
          {DURATION_PRESETS.map((minutes) => (
            <option key={minutes} value={minutes}>
              {minutes} minutes
            </option>
          ))}
          <option value="infinite">Infinite</option>
          <option value="custom">Custom</option>
        </select>
      </label>
      {custom ? (
        <label className="block text-xs">
          Custom minutes
          <input
            className="mt-1 w-full rounded-xl bg-white/10 p-2"
            max={120}
            min={5}
            onChange={(event) => onDraft({ ...draft, durationMinutes: Number(event.target.value) })}
            type="number"
            value={draft.durationMinutes}
          />
        </label>
      ) : null}
      <label className="block text-xs">
        Rotation
        <select
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          onChange={(event) =>
            onDraft({ ...draft, rotationSeconds: Number(event.target.value) as PrimePrescription['rotationSeconds'] })
          }
          value={draft.rotationSeconds}
        >
          {[15, 30, 60, 90].map((seconds) => (
            <option key={seconds} value={seconds}>
              {seconds} seconds
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs">
        Preset
        <select
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          defaultValue=""
          onChange={(event) => {
            const preset = ASSUMPTION_PRESETS.find((entry) => entry.publicCode === event.target.value)
            if (!preset) {
              return
            }
            const playlists = {
              physical: [...draft.playlists.physical],
              emotional: [...draft.playlists.emotional],
              mental: [...draft.playlists.mental],
              causal: [...draft.playlists.causal],
            }
            for (const code of preset.sigilCodes) {
              const sigil = publishedPilotSigils().find((entry) => entry.publicCode === code)
              if (!sigil) {
                continue
              }
              playlists[sigil.domain] = [
                ...playlists[sigil.domain].filter((item) => item.sigilCode !== code),
                { sigilCode: code, amplification: 4 as const },
              ]
            }
            onDraft({ ...draft, playlists, sessionName: preset.name })
          }}
        >
          <option value="">Choose a preset</option>
          {ASSUMPTION_PRESETS.filter((preset) => DEMONSTRATION_PRESETS.includes(preset.publicCode)).map((preset) => (
            <option key={preset.publicCode} value={preset.publicCode}>
              {preset.name}
            </option>
          ))}
        </select>
      </label>
      <button
        className="rounded-full bg-white/10 px-3 py-1 text-xs"
        onClick={() => onDraft({ ...createDefaultPrescription(), homunculus: draft.homunculus })}
        type="button"
      >
        Reset to defaults
      </button>
      <label className="block text-xs">
        Saved sessions
        <select className="mt-1 w-full rounded-xl bg-white/10 p-2" defaultValue="" onChange={(event) => onLoad(event.target.value)}>
          <option value="">Load a saved session</option>
          {saved.map((session) => (
            <option key={session.id} value={session.id}>
              {session.name}
              {session.warnings.length > 0 ? ' (needs replacement)' : ''}
            </option>
          ))}
        </select>
      </label>
    </section>
  )
}

export function FigurePreview({
  avatar,
  faceUrl,
  frame,
  showBody,
  showFace,
  compact = false,
}: {
  avatar: 'male' | 'female'
  faceUrl: string | null
  frame: { left: number; top: number; size: number }
  showBody: boolean
  showFace: boolean
  compact?: boolean
}) {
  if (!showBody) {
    return <p className="text-xs text-white" data-testid="prime-appearance-preview">The face is placed on the body figure. Hiding the body also hides the face.</p>
  }
  const height = faceFrameHeight(frame.size)
  return (
    <div className={`relative aspect-[9/16] ${compact ? 'h-24' : 'h-40'}`} data-testid="prime-appearance-preview">
      <img alt="" className="h-full w-full object-contain" src={avatar === 'female' ? '/prime/avatars/female.png' : '/prime/avatars/male.png'} />
      {showFace && faceUrl ? (
        <img
          alt=""
          className="absolute bg-transparent object-contain"
          data-testid="prime-appearance-face"
          src={faceUrl}
          style={{ left: `${frame.left}%`, top: `${frame.top}%`, width: `${frame.size}%`, height: `${height}%` }}
        />
      ) : null}
    </div>
  )
}

export function AppearanceCard({
  draft,
  errorMessage = '',
  faceUrl,
  onAvatar,
  onFaceApplied,
  onFaceRemoved,
  onRemember,
  onVisibility,
  pose = null,
  remember = false,
  savedMessage = '',
  sourceUrl = null,
}: {
  draft: PrimePrescription
  errorMessage?: string
  faceUrl: string | null
  onAvatar: (avatar: 'male' | 'female') => void
  onFaceApplied: (value: ConfirmedCrop) => void
  onFaceRemoved: () => void
  onRemember?: (remember: boolean) => void
  onVisibility: (patch: { showFace?: boolean; showBody?: boolean }) => void
  pose?: CropTransform | null
  remember?: boolean
  savedMessage?: string
  sourceUrl?: string | null
}) {
  const [cropping, setCropping] = useState(false)
  const avatar = draft.homunculus.avatar
  const frame = draft.homunculus.faces[avatar].frame
  return (
    <section className="rounded-3xl border border-white/15 bg-black/35 p-4 backdrop-blur-sm" data-testid="prime-appearance">
      <h2 className="text-sm font-semibold">Your Appearance</h2>
      {cropping ? null : <p className="mt-1 text-xs text-white/75">Personalize your session with your own face and body figure.</p>}
      <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-start">
        {cropping || !faceUrl ? null : (
          <FigurePreview avatar={avatar} faceUrl={faceUrl} frame={frame} showBody={draft.homunculus.showBody} showFace={draft.homunculus.showFace} />
        )}
        <div className="min-w-0 flex-1">
          <FaceStudio
            appliedUrl={faceUrl}
            avatar={avatar}
            errorMessage={errorMessage}
            onApply={onFaceApplied}
            onAvatar={onAvatar}
            onCroppingChange={setCropping}
            onRemember={onRemember}
            onRemove={onFaceRemoved}
            pose={pose}
            remember={remember}
            savedMessage={savedMessage}
            showAppliedPreview={false}
            sourceUrl={sourceUrl}
          />
        </div>
      </div>
      {cropping ? null : (
        <>
          {faceUrl ? (
            <label className="mt-4 flex min-h-11 items-center gap-2 text-xs">
              <input
                checked={draft.homunculus.showFace}
                className="h-11 w-11"
                data-testid="prime-show-face"
                onChange={(event) => onVisibility({ showFace: event.target.checked })}
                type="checkbox"
              />
              Show My Face
            </label>
          ) : null}
          <label className="mt-2 flex min-h-11 items-center gap-2 text-xs">
            <input
              checked={draft.homunculus.showBody}
              className="h-11 w-11"
              data-testid="prime-show-body"
              onChange={(event) => onVisibility({ showBody: event.target.checked })}
              type="checkbox"
            />
            Show Body Figure
          </label>
          {!draft.homunculus.showBody ? <p className="mt-1 text-xs text-white">The face is placed on the body figure. Hiding the body also hides the face.</p> : null}
        </>
      )}
    </section>
  )
}

function HomunculusSection({
  draft,
  errorMessage = '',
  faceUrl,
  onFaceApplied,
  onFaceRemoved,
  onRemember,
  onVisibility,
  onAvatar,
  pose = null,
  remember = false,
  savedMessage = '',
  sourceUrl = null,
}: {
  draft: PrimePrescription
  errorMessage?: string
  faceUrl: string | null
  onFaceApplied: (value: ConfirmedCrop) => void
  onFaceRemoved: () => void
  onRemember?: (remember: boolean) => void
  onVisibility: (patch: { showFace?: boolean; showBody?: boolean }) => void
  onAvatar: (avatar: 'male' | 'female') => void
  pose?: CropTransform | null
  remember?: boolean
  savedMessage?: string
  sourceUrl?: string | null
}) {
  const [cropping, setCropping] = useState(false)
  return (
    <section>
      <h2 className="text-sm text-white">Your Appearance</h2>
      {cropping ? null : <p className="mt-1 text-xs text-white/70">Choose how you'd like to appear in your RAYD8 Prime session.</p>}
      <div className="mt-3">
        <FaceStudio
          appliedUrl={faceUrl}
          avatar={draft.homunculus.avatar}
          errorMessage={errorMessage}
          onApply={onFaceApplied}
          onAvatar={onAvatar}
          onCroppingChange={setCropping}
          onRemember={onRemember}
          onRemove={onFaceRemoved}
          pose={pose}
          remember={remember}
          savedMessage={savedMessage}
          sourceUrl={sourceUrl}
        />
      </div>
      {cropping ? null : faceUrl ? (
      <label className="mt-4 flex min-h-11 items-center gap-2 text-xs">
        <input
          checked={draft.homunculus.showFace}
          className="h-11 w-11"
          data-testid="prime-show-face"
          onChange={(event) => onVisibility({ showFace: event.target.checked })}
          type="checkbox"
        />
        Show My Face
      </label>
      ) : null}
      {cropping ? null : (
      <label className="mt-2 flex min-h-11 items-center gap-2 text-xs">
        <input
          checked={draft.homunculus.showBody}
          className="h-11 w-11"
          data-testid="prime-show-body"
          onChange={(event) => onVisibility({ showBody: event.target.checked })}
          type="checkbox"
        />
        Show Body Figure
      </label>
      )}
      {!draft.homunculus.showBody ? (
        <p className="mt-1 text-xs text-white">The face is placed on the body figure. Hiding the body also hides the face.</p>
      ) : null}
    </section>
  )
}

function sequenceValue(palette: readonly string[]) {
  if (palette.length <= 1) {
    return 'single'
  }
  const match = ATMOSPHERE_IDS.find((atmosphere) => {
    const colors = ATMOSPHERE_PALETTES[atmosphere]
    return colors.length === palette.length && colors.every((color, index) => color === palette[index])
  })
  return match ?? 'single'
}

const GLYPH_INTERVALS = [5000, 10000, 15000, 20000, 30000, 45000, 60000]

export function GlyphLifeControls({
  hex,
  onChange,
}: {
  hex: PrimePrescription['hexGrid']
  onChange: (patch: Partial<PrimePrescription['hexGrid']>) => void
}) {
  const intervals = GLYPH_INTERVALS.includes(hex.glyphIntervalMs as (typeof GLYPH_INTERVALS)[number])
    ? GLYPH_INTERVALS
    : [...GLYPH_INTERVALS, hex.glyphIntervalMs].sort((left, right) => left - right)
  return (
    <div className="space-y-3">
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input
          checked={hex.glyphBreathEnabled}
          className="h-11 w-11"
          data-testid="prime-glyph-breath"
          onChange={(event) => onChange({ glyphBreathEnabled: event.target.checked })}
          type="checkbox"
        />
        Glyph breathing
      </label>
      {!hex.glyphBreathEnabled ? (
        <p className="text-xs text-white">Breathing speed and strength stay unavailable until glyph breathing is on.</p>
      ) : null}
      <label className="block text-xs">
        Breathing speed {(hex.glyphBreathCycleMs / 1000).toFixed(0)}s
        <input
          className="mt-1 h-11 w-full"
          data-testid="prime-glyph-breath-speed"
          disabled={!hex.glyphBreathEnabled}
          title={hex.glyphBreathEnabled ? 'Length of one inhale and exhale' : 'Turn glyph breathing on to change this.'}
          max={15000}
          min={5000}
          onChange={(event) => onChange({ glyphBreathCycleMs: Number(event.target.value) })}
          step={1000}
          type="range"
          value={hex.glyphBreathCycleMs}
        />
      </label>
      <label className="block text-xs">
        Breathing size. Shrinks to {Math.round(glyphBreathScale(-Math.PI / 2, hex.glyphBreathScale) * 100)}%. Expands to {Math.round(glyphBreathScale(Math.PI / 2, hex.glyphBreathScale) * 100)}%.
        <input
          className="mt-1 h-11 w-full"
          data-testid="prime-glyph-breath-strength"
          disabled={!hex.glyphBreathEnabled}
          title={hex.glyphBreathEnabled ? 'Full breath shrinks to 25% and expands to 105% of the fitted glyph.' : 'Turn glyph breathing on to change this.'}
          max={1}
          min={0}
          onChange={(event) => onChange({ glyphBreathScale: Number(event.target.value) })}
          step={0.1}
          type="range"
          value={hex.glyphBreathScale}
        />
      </label>
      <label className="block text-xs">
        Change glyph positions every
        <select
          className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2"
          data-testid="prime-glyph-interval"
          onChange={(event) => onChange({ glyphIntervalMs: Number(event.target.value) })}
          value={hex.glyphIntervalMs}
        >
          {intervals.map((interval) => (
            <option key={interval} value={interval}>
              {interval / 1000} seconds
            </option>
          ))}
        </select>
      </label>
      <GlyphPoolEditor hex={hex} onChange={onChange} />
      <details className="rounded-xl border border-white/10 p-2">
        <summary className="min-h-11 cursor-pointer text-xs text-white/70">Advanced</summary>
        <label className="mt-2 block text-xs">
          Glyph change duration {(hex.glyphTransitionMs / 1000).toFixed(1)}s
          <input
            className="mt-1 h-11 w-full"
            max={3000}
            min={500}
            onChange={(event) => onChange({ glyphTransitionMs: Number(event.target.value) })}
            step={100}
            type="range"
            value={hex.glyphTransitionMs}
          />
        </label>
      </details>
    </div>
  )
}

function GlyphPoolEditor({
  hex,
  onChange,
}: {
  hex: PrimePrescription['hexGrid']
  onChange: (patch: Partial<PrimePrescription['hexGrid']>) => void
}) {
  const [query, setQuery] = useState('')
  const needle = query.trim().toLowerCase()
  const selected = new Set(hex.glyphPool.map((pick) => pick.id))
  const results = IMAGE_GLYPH_INDEX.filter((glyph) => {
    if (selected.has(glyph.id)) return false
    if (!needle) return true
    return [glyph.name, glyph.system, ...glyph.keywords, ...glyph.synonyms].join(' ').toLowerCase().includes(needle)
  }).slice(0, 6)
  const recommendationSame = hex.glyphFocus === hex.glyphRecommendationFocus && JSON.stringify(hex.glyphPool) === JSON.stringify(hex.glyphRecommendation)
  const fullLibrary = hex.glyphFocus === 'general' && hex.glyphPool.length === 0
  return (
    <div className="space-y-2">
      <label className="block text-xs">
        Image glyph focus
        <select
          className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2"
          data-testid="prime-glyph-focus"
          onChange={(event) => onChange({ glyphFocus: event.target.value as GlyphFocus })}
          value={hex.glyphFocus}
        >
          <option value="specific">Specific focus</option>
          <option value="balanced">Balanced focus</option>
          <option value="general">General wellness</option>
        </select>
      </label>
      <p className="text-xs text-white/75" data-testid="prime-glyph-pool-summary">
        {fullLibrary
          ? `All ${IMAGE_GLYPH_INDEX.length} original Image Glyphs.`
          : `${hex.glyphPool.length} selected. ${hex.glyphPool.filter((pick) => pick.role === 'primary').length} direct, ${hex.glyphPool.filter((pick) => pick.role === 'supporting').length} supporting.`}
      </p>
      <ul className="space-y-1">
        {hex.glyphPool.map((pick) => (
          <li className="flex items-center gap-2 text-xs" key={pick.id}>
            <img alt="" className="h-8 w-8 object-contain" src={amritaGlyphUrl(pick.id)} />
            <span className="min-w-0 flex-1">{imageGlyphName(pick.id)} · {pick.role}</span>
            <button
              className="min-h-11 px-2"
              data-testid={`prime-glyph-remove-${pick.id}`}
              onClick={() => onChange({ glyphPool: hex.glyphPool.filter((item) => item.id !== pick.id) })}
              type="button"
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
      <label className="block text-xs">
        Search original Image Glyphs
        <input
          className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2"
          data-testid="prime-glyph-search"
          onChange={(event) => setQuery(event.target.value)}
          value={query}
        />
      </label>
      <ul className="space-y-1">
        {results.map((glyph) => (
          <li key={glyph.id}>
            <button
              className="flex min-h-11 w-full items-center gap-2 text-left text-xs"
              data-testid={`prime-glyph-add-${glyph.id}`}
              onClick={() => onChange({ glyphPool: [...hex.glyphPool, { id: glyph.id, role: 'primary' }], glyphFocus: hex.glyphFocus === 'general' ? 'specific' : hex.glyphFocus })}
              type="button"
            >
              <img alt="" className="h-8 w-8 object-contain" src={amritaGlyphUrl(glyph.id)} />
              {glyph.name}
            </button>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <button
          className="min-h-11 rounded-full bg-white/10 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="prime-glyph-clear"
          disabled={hex.glyphPool.length === 0 && hex.glyphFocus === 'specific'}
          onClick={() => onChange({ glyphPool: [], glyphFocus: 'specific' })}
          title={hex.glyphPool.length === 0 && hex.glyphFocus === 'specific' ? 'No Image Glyphs are selected.' : 'Clear the Image Glyph selection.'}
          type="button"
        >
          Clear selection
        </button>
        <button
          className="min-h-11 rounded-full bg-white/10 px-3 text-xs disabled:cursor-not-allowed disabled:opacity-50"
          data-testid="prime-glyph-restore"
          disabled={recommendationSame}
          onClick={() => onChange({ glyphPool: hex.glyphRecommendation, glyphFocus: hex.glyphRecommendationFocus })}
          title={recommendationSame ? 'The Agent recommendation is already selected.' : 'Restore the Agent recommendation.'}
          type="button"
        >
          Restore Agent recommendation
        </button>
      </div>
    </div>
  )
}

function HoneycombSection({
  draft,
  onDraft,
}: {
  draft: PrimePrescription
  onDraft: (recipe: PrimePrescription) => void
}) {
  const hex = draft.hexGrid
  function update(patch: Partial<PrimePrescription['hexGrid']>) {
    onDraft({ ...draft, hexGrid: { ...hex, ...patch } })
  }
  return (
    <section className="mt-6 space-y-3">
      <h2 className="text-xs uppercase tracking-[0.18em] text-white/60">Honeycomb</h2>
      <label className="block text-xs">
        Hexagon width {Math.round(hex.tileSize)} px
        <input className="mt-1 w-full" max={220} min={40} onChange={(event) => update({ tileSize: Number(event.target.value) })} type="range" value={hex.tileSize} />
      </label>
      <label className="block text-xs">
        Outline color
        <select
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          onChange={(event) => update({ spectralPalette: [event.target.value as PrimePrescription['hexGrid']['spectralPalette'][number]] })}
          value={hex.spectralPalette[0]}
        >
          {SPECTRAL_IDS.map((color) => (
            <option key={color} value={color}>
              {color}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs">
        Color sequence
        <select
          className="mt-1 w-full rounded-xl bg-white/10 p-2"
          onChange={(event) => {
            if (event.target.value === 'single') {
              update({ spectralPalette: [hex.spectralPalette[0] ?? 'aqua'] })
              return
            }
            const palette = ATMOSPHERE_PALETTES[event.target.value as keyof typeof ATMOSPHERE_PALETTES]
            update({ spectralPalette: [...palette] })
          }}
          value={sequenceValue(hex.spectralPalette)}
        >
          <option value="single">Single color</option>
          {ATMOSPHERE_IDS.map((atmosphere) => (
            <option key={atmosphere} value={atmosphere}>
              {atmosphere}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs">
        Outline thickness {(hex.outlineWidth ?? 1.25).toFixed(2)} px
        <input className="mt-1 w-full" max={4} min={0.5} onChange={(event) => update({ outlineWidth: Number(event.target.value) })} step={0.25} type="range" value={hex.outlineWidth ?? 1.25} />
      </label>
      <label className="block text-xs">
        Outline opacity {Math.round(hex.boundaryOpacity * 100)}%
        <input className="mt-1 w-full" max={1} min={0} onChange={(event) => update({ boundaryOpacity: Number(event.target.value) })} step={0.05} type="range" value={hex.boundaryOpacity} />
      </label>
      <label className="block text-xs">
        Sequence speed {Math.round(hex.colorTransitionSpeed / 1000)}s
        <input className="mt-1 w-full" max={20000} min={400} onChange={(event) => update({ colorTransitionSpeed: Number(event.target.value) })} step={200} type="range" value={hex.colorTransitionSpeed} />
      </label>
      <label className="block text-xs">
        Glyph visibility {Math.round((hex.glyphOpacity ?? 0.92) * 100)}%
        <input className="mt-1 w-full" max={1} min={0} onChange={(event) => update({ glyphOpacity: Number(event.target.value) })} step={0.05} type="range" value={hex.glyphOpacity ?? 0.92} />
      </label>
      <GlyphLifeControls hex={hex} onChange={update} />
    </section>
  )
}

function Group({ children, open = false, title }: { children: ReactNode; open?: boolean; title: string }) {
  return (
    <details className="mt-4 rounded-2xl border border-white/10 p-3" open={open}>
      <summary className="min-h-11 cursor-pointer text-xs uppercase tracking-[0.18em] text-white/70">{title}</summary>
      <div className="mt-3">{children}</div>
    </details>
  )
}

function ReviewSection({
  draft,
  searchSigils,
}: {
  draft: PrimePrescription
  searchSigils: (query: string, domain: Channel) => Promise<PublishedSigil[]>
}) {
  const [names, setNames] = useState<Record<string, string>>({})
  useEffect(() => {
    let current = true
    void Promise.all(CHANNELS.map((channel) => searchSigils('', channel)))
      .then((lists) => {
        if (!current) return
        const next: Record<string, string> = {}
        for (const sigil of lists.flat()) next[sigil.publicCode] = sigil.name
        setNames(next)
      })
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [searchSigils])
  return (
    <ul className="space-y-2 text-xs">
      {CHANNELS.map((channel) => (
        <li key={channel}>
          <span className="uppercase tracking-[0.14em] text-white/50">{channel}</span>
          <span className="mt-1 block">
            {draft.playlists[channel].map((item) => names[item.sigilCode] ?? item.sigilCode).join(', ')}
          </span>
        </li>
      ))}
    </ul>
  )
}

function StageMixSection({
  draft,
  onDraft,
  onPreview,
  onStopPreview,
  part,
  previewId = null,
}: {
  draft: PrimePrescription
  onDraft: (recipe: PrimePrescription) => void
  onPreview?: (musicId: string) => void
  onStopPreview?: () => void
  part: 'visual' | 'music'
  previewId?: string | null
}) {
  const audio = draft.audio
  if (part === 'music') {
    const selected = playbackChoice(draft)
    return (
      <section className="space-y-3">
        <div>
          <p className="text-xs text-white">Playback</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PLAYBACK_CHOICES.map(({ choice, label }) => (
              <button
                aria-pressed={selected === choice}
                className={`min-h-11 rounded-full border px-3 text-xs text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df8ff] ${selected === choice ? 'border-[rgba(157,248,255,0.9)] bg-[rgba(157,248,255,0.22)]' : 'border-white/55 bg-white/12 hover:bg-white/20'}`}
                data-testid={`prime-setup-playback-${choice}`}
                key={choice}
                onClick={() => onDraft(withPlaybackChoice(draft, choice))}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-xs text-white">Visuals is the silent pattern. Music plays the selected soundtrack and hides that pattern. Neither turns both off. The session clock stays put.</p>
        {onPreview && onStopPreview ? (
          <MusicLibrary
            onChange={onDraft}
            onPreview={onPreview}
            onStopPreview={onStopPreview}
            prescription={draft}
            previewId={previewId}
          />
        ) : null}
        <label className="block text-xs">
          Volume {musicGainToPercent(audio.musicGain)}%
          <input aria-label="Music volume" className="mt-1 h-11 w-full" max={100} min={0} onChange={(event) => onDraft({ ...draft, audio: { ...audio, musicGain: percentToMusicGain(Number(event.target.value)) } })} step={1} type="range" value={musicGainToPercent(audio.musicGain)} />
        </label>
      </section>
    )
  }
  return (
    <section className="space-y-3">
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input checked={draft.cymatics.enabled} className="h-11 w-11" onChange={(event) => onDraft({ ...draft, cymatics: { ...draft.cymatics, enabled: event.target.checked } })} type="checkbox" />
        Cymatics
      </label>
      <label className="block text-xs">
        Cymatics opacity {draft.cymatics.opacity.toFixed(2)}
        <input className="mt-1 h-11 w-full" max={0.5} min={0.2} onChange={(event) => onDraft({ ...draft, cymatics: { ...draft.cymatics, opacity: Number(event.target.value) } })} step={0.02} type="range" value={draft.cymatics.opacity} />
      </label>
      <div>
        <p className="text-xs">Visualizer speed</p>
        <div className="mt-1 flex flex-wrap gap-2">
          {CYMATIC_TEMPOS.map((tempo) => (
            <button
              aria-pressed={draft.cymatics.tempo === tempo}
              className={`min-h-11 rounded-full border px-3 text-xs ${draft.cymatics.tempo === tempo ? 'border-[rgba(157,248,255,0.58)] bg-[rgba(157,248,255,0.14)]' : 'border-white/15'}`}
              data-testid={`prime-cymatic-tempo-${tempo}-draft`}
              key={tempo}
              onClick={() => onDraft({ ...draft, cymatics: { ...draft.cymatics, tempo } })}
              type="button"
            >
              {tempo === 'subtle' ? 'Subtle' : tempo === 'pulse' ? 'Pulse' : 'Oscillate'}
            </button>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-white/75">Subtle drifts slowly. Pulse is fast and bright. Oscillate moves out and back.</p>
      </div>
      <label className="block text-xs">
        Pattern intensity {draft.cymatics.patternResponse.toFixed(2)}
        <input className="mt-1 h-11 w-full" data-testid="prime-pattern-response-draft" max={1} min={0} onChange={(event) => onDraft({ ...draft, cymatics: { ...draft.cymatics, patternResponse: Number(event.target.value) } })} step={0.05} type="range" value={draft.cymatics.patternResponse} />
      </label>
      <label className="block text-xs">
        Speed {draft.cymatics.motion.toFixed(2)}
        <input className="mt-1 h-11 w-full" data-testid="prime-cymatic-motion-draft" max={1} min={0} onChange={(event) => onDraft({ ...draft, cymatics: { ...draft.cymatics, motion: Number(event.target.value) } })} step={0.05} type="range" value={draft.cymatics.motion} />
      </label>
      <label className="block text-xs">
        Visual pattern
        <select className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2" onChange={(event) => onDraft({ ...draft, audio: { ...audio, frequencyFormula: event.target.value as PrimePrescription['audio']['frequencyFormula'] }, cymatics: { ...draft.cymatics, formula: event.target.value as PrimePrescription['cymatics']['formula'] } })} value={audio.frequencyFormula}>
          {FREQUENCY_FORMULAS.map((formula) => (
            <option key={formula} value={formula}>
              {formula === 'demo-still' ? 'Still' : formula === 'demo-rise' ? 'Rise' : 'Warm'}
            </option>
          ))}
        </select>
      </label>
      <p className="text-xs text-white/60">Cymatics are silent. Changing the pattern does not start a tone or move the session clock.</p>
      {PRIME_CELLULAR_FLOW_ENABLED ? (
      <>
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input checked={draft.fibonacciFlow.enabled} className="h-11 w-11" onChange={(event) => onDraft({ ...draft, fibonacciFlow: { ...draft.fibonacciFlow, enabled: event.target.checked } })} type="checkbox" />
        Cellular flow
      </label>
      <label className="block text-xs">
        Flow intensity
        <select
          className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2"
          data-testid="prime-flow-intensity"
          onChange={(event) => onDraft({ ...draft, fibonacciFlow: { ...draft.fibonacciFlow, flowIntensity: event.target.value as PrimePrescription['fibonacciFlow']['flowIntensity'] } })}
          value={draft.fibonacciFlow.flowIntensity}
        >
          <option value="subtle">Subtle</option>
          <option value="balanced">Balanced</option>
          <option value="active">Active</option>
        </select>
      </label>
      </>
      ) : null}
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input checked={draft.aurora.enabled} className="h-11 w-11" onChange={(event) => onDraft({ ...draft, aurora: { enabled: event.target.checked } })} type="checkbox" />
        Aurora
      </label>
      <label className="flex min-h-11 items-center gap-2 text-xs">
        <input checked={draft.perimeter.enabled} className="h-11 w-11" onChange={(event) => onDraft({ ...draft, perimeter: { ...draft.perimeter, enabled: event.target.checked } })} type="checkbox" />
        Perimeter samples
      </label>
    </section>
  )
}

function localSigils(channel: Channel, query: string): PublishedSigil[] {
  const needle = query.trim().toLowerCase()
  return publishedPilotSigils()
    .filter((sigil) => sigil.domain === channel)
    .filter((sigil) => {
      if (!needle) {
        return true
      }
      return [sigil.name, sigil.description, sigil.category, ...sigil.primaryKeywords].join(' ').toLowerCase().includes(needle)
    })
    .map((sigil) => ({
      publicCode: sigil.publicCode,
      name: sigil.name,
      description: sigil.description,
      domain: sigil.domain,
      category: sigil.category,
      keywords: sigil.primaryKeywords,
    }))
}

function ChannelSection({
  channel,
  draft,
  getToken,
  onDraft,
  searchSigils,
}: {
  channel: Channel
  draft: PrimePrescription
  getToken: () => Promise<string | null>
  onDraft: (recipe: PrimePrescription) => void
  searchSigils: (query: string, domain: Channel) => Promise<PublishedSigil[]>
}) {
  const [query, setQuery] = useState('')
  const [catalog, setCatalog] = useState<PublishedSigil[] | null>(null)
  const playlist = draft.playlists[channel]
  const published = catalog ?? []
  const missing = catalog ? playlist.filter((item) => !published.some((sigil) => sigil.publicCode === item.sigilCode)) : []
  const needle = query.trim().toLowerCase()
  const results = published.filter((sigil) => {
    if (!needle) return true
    return [sigil.name, sigil.description, sigil.category, ...sigil.keywords].join(' ').toLowerCase().includes(needle)
  })

  useEffect(() => {
    let current = true
    void searchSigils('', channel)
      .then((sigils) => {
        if (current) setCatalog(sigils)
      })
      .catch(() => {
        if (current) setCatalog(localSigils(channel, ''))
      })
    return () => {
      current = false
    }
  }, [channel, searchSigils])

  function update(next: PrimePrescription['playlists'][Channel]) {
    onDraft({ ...draft, playlists: { ...draft.playlists, [channel]: next } })
  }

  return (
    <section className="mt-6">
      <h2 className="text-xs uppercase tracking-[0.18em] text-white/60">
        {channel} ({playlist.length})
      </h2>
      {missing.length > 0 ? (
        <p className="mt-2 text-xs text-amber-200">Missing published sigil: {missing.map((item) => item.sigilCode).join(', ')}. Choose a replacement.</p>
      ) : null}
      <ul className="mt-2 space-y-2">
        {playlist.map((item, index) => (
          <li className="rounded-xl bg-white/5 p-2" key={`${item.sigilCode}-${index}`}>
            <div className="flex items-center gap-2">
              <span className="h-10 w-10 shrink-0">
                <PublishedArtwork amplification={item.amplification} code={item.sigilCode} getToken={getToken} label={item.sigilCode} />
              </span>
              <p className="text-xs">{published.find((sigil) => sigil.publicCode === item.sigilCode)?.name ?? item.sigilCode}</p>
            </div>
            <label className="mt-1 block text-[10px] text-white/60">
              Amplification {item.amplification} ({outlinePx(item.amplification)} px)
              <input
                className="mt-1 w-full"
                max={8}
                min={1}
                onChange={(event) => {
                  const amplification = Number(event.target.value) as PrimePrescription['playlists'][Channel][number]['amplification']
                  update(playlist.map((entry, entryIndex) => (entryIndex === index ? { ...entry, amplification } : entry)))
                }}
                type="range"
                value={item.amplification}
              />
            </label>
            <div className="mt-1 flex gap-2">
              <button className="text-[10px] uppercase" disabled={index === 0} onClick={() => update(move(playlist, index, -1))} type="button">
                Up
              </button>
              <button
                className="text-[10px] uppercase"
                disabled={index === playlist.length - 1}
                onClick={() => update(move(playlist, index, 1))}
                type="button"
              >
                Down
              </button>
              <button
                className="text-[10px] uppercase"
                disabled={false}
                onClick={() => update(playlist.filter((_, entryIndex) => entryIndex !== index))}
                type="button"
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
      <label className="mt-2 block text-xs">
        Search published sigils
        <input className="mt-1 w-full rounded-xl bg-white/10 p-2" onChange={(event) => setQuery(event.target.value)} value={query} />
      </label>
      <ul className="mt-2 space-y-1">
        {results.map((sigil) => (
          <li key={sigil.publicCode}>
            <button
              className="w-full rounded-xl bg-white/10 px-2 py-1 text-left text-xs"
              onClick={() => {
                if (playlist.some((item) => item.sigilCode === sigil.publicCode) || playlist.length >= 24) {
                  return
                }
                update([...playlist, { sigilCode: sigil.publicCode, amplification: 4 }])
              }}
              type="button"
            >
              <span className="mb-1 block h-8 w-8">
                <PublishedArtwork code={sigil.publicCode} getToken={getToken} label={sigil.name} />
              </span>
              {sigil.name}
              <span className="block text-[10px] text-white/50">{sigil.description}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

function move<T>(items: T[], index: number, direction: -1 | 1) {
  const next = [...items]
  const target = index + direction
  const current = next[index]
  const swap = next[target]
  if (!current || !swap) {
    return items
  }
  next[index] = swap
  next[target] = current
  return next
}
