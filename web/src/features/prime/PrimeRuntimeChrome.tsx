import { useEffect, useRef, useState } from 'react'
import { CYMATIC_TEMPOS, FREQUENCY_FORMULAS } from '../../../../api/src/modules/prime/core/audio.ts'
import { PRIME_CELLULAR_FLOW_ENABLED } from '../../../../api/src/modules/prime/core/cellularFlow.ts'
import { ATMOSPHERE_IDS, ATMOSPHERE_PALETTES } from '../../../../api/src/modules/prime/core/palette.ts'
import {
  FRAME_CHANNELS,
  musicGainToPercent,
  percentToMusicGain,
  playbackChoice,
  shownPlaylistItem,
  withMusicGain,
  withPlaybackChoice,
  withShownAmplification,
  type ToolbarPanel,
} from '../../../../api/src/modules/prime/core/playerControls.ts'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { FaceStudio, type ConfirmedCrop } from './FaceStudio'
import type { CropTransform } from './faceCrop'
import { GlyphLifeControls } from './PrimeControlPanel'
import { MusicLibrary, PLAYBACK_CHOICES } from './MusicLibrary'
import { usePrimeViewer } from './PrimeLandscapeLock'

const CYMATIC_TEMPO_LABELS = { subtle: 'Subtle', pulse: 'Pulse', oscillate: 'Oscillate' } as const
const IDLE_MS = 2400
const DURATIONS = [15, 30, 45, 60, 90] as const
const ROTATIONS = [15, 30, 60, 90] as const
const AMPS = [1, 2, 3, 4, 5, 6, 7, 8] as const

type Panel = ToolbarPanel | null

export function PrimeRuntimeChrome({
  elapsedLabel,
  elapsedMs,
  onExit,
  onPatch,
  onReturn,
  onToggleAgent,
  prescription,
  running,
  paused,
  onStart,
  onPause,
  onResume,
  faceUrl,
  sourceUrl = null,
  pose = null,
  remember = false,
  savedMessage = '',
  errorMessage = '',
  onRemember,
  onFaceApplied,
  onFaceRemoved,
  onPreview,
  onStopPreview,
  previewId,
  uploadRequest = 0,
}: {
  elapsedLabel: string
  elapsedMs: number
  onExit: () => void
  onPatch: (recipe: PrimePrescription) => void
  onReturn: () => void
  onToggleAgent: () => void
  prescription: PrimePrescription
  running: boolean
  paused: boolean
  onStart: () => void
  onPause: () => void
  onResume: () => void
  faceUrl: string | null
  sourceUrl?: string | null
  pose?: CropTransform | null
  remember?: boolean
  savedMessage?: string
  errorMessage?: string
  onRemember?: (remember: boolean) => void
  onFaceApplied: (crop: ConfirmedCrop) => void
  onFaceRemoved: () => void
  onPreview: (musicId: string) => void
  onStopPreview: () => void
  previewId: string | null
  uploadRequest?: number
}) {
  const [visible, setVisible] = useState(true)
  const [cropping, setCropping] = useState(false)
  const [panel, setPanel] = useState<Panel>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [fullscreenNote, setFullscreenNote] = useState('')
  const [menuBox, setMenuBox] = useState<{ left: number; bottom: number; width: number }>({ left: 12, bottom: 88, width: 320 })
  const viewer = usePrimeViewer()
  const hideTimer = useRef<number | null>(null)
  const panelRef = useRef<Panel>(null)
  const chromeRef = useRef<HTMLDivElement>(null)
  const popoverRef = useRef<HTMLDivElement>(null)
  const buttonRefs = useRef<Partial<Record<Exclude<Panel, null>, HTMLButtonElement | null>>>({})
  const rememberedPercent = useRef(musicGainToPercent(prescription.audio.musicGain) || 70)
  const runningRef = useRef(running)
  const pausedRef = useRef(paused)
  panelRef.current = panel
  runningRef.current = running
  pausedRef.current = paused

  function show() {
    setVisible(true)
    if (hideTimer.current !== null) {
      window.clearTimeout(hideTimer.current)
    }
    hideTimer.current = window.setTimeout(() => {
      if (!panelRef.current && runningRef.current && !pausedRef.current) {
        setVisible(false)
      }
    }, IDLE_MS)
  }

  useEffect(() => {
    const ping = () => show()
    window.addEventListener('pointermove', ping, { passive: true })
    window.addEventListener('pointerdown', ping, { passive: true })
    window.addEventListener('keydown', ping)
    return () => {
      window.removeEventListener('pointermove', ping)
      window.removeEventListener('pointerdown', ping)
      window.removeEventListener('keydown', ping)
      if (hideTimer.current !== null) {
        window.clearTimeout(hideTimer.current)
      }
    }
  }, [])

  useEffect(() => {
    if (uploadRequest > 0) {
      setPanel('photo')
      setVisible(true)
    }
  }, [uploadRequest])

  useEffect(() => {
    if (!running || paused || panel) {
      setVisible(true)
      return
    }
    const timer = window.setTimeout(() => {
      if (!panelRef.current && runningRef.current && !pausedRef.current) {
        setVisible(false)
      }
    }, IDLE_MS)
    return () => window.clearTimeout(timer)
  }, [panel, paused, running])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    if (!running) setPanel(null)
  }, [running])

  useEffect(() => {
    if (!panel) return
    const root = chromeRef.current
    const button = buttonRefs.current[panel]
    if (root && button) {
      const rootBox = root.getBoundingClientRect()
      const buttonBox = button.getBoundingClientRect()
      const width = Math.min(360, Math.max(220, rootBox.width - 24))
      const rawLeft = buttonBox.left - rootBox.left + buttonBox.width / 2 - width / 2
      setMenuBox({
        width,
        left: Math.max(8, Math.min(rawLeft, rootBox.width - width - 8)),
        bottom: Math.max(8, rootBox.bottom - buttonBox.top + 8),
      })
    }
    if (root) root.dataset.menuListeners = String(Number(root.dataset.menuListeners || 0) + 1)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanel(null)
    }
    const onPointer = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (popoverRef.current?.contains(target)) return
      if (target instanceof Element && target.closest('[data-toolbar-button]')) return
      setPanel(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointer)
    return () => {
      if (root) root.dataset.menuListeners = String(Math.max(0, Number(root.dataset.menuListeners || 1) - 1))
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointer)
    }
  }, [panel])

  function togglePanel(next: Exclude<Panel, null>) {
    setPanel((current) => (current === next ? null : next))
    show()
  }

  const volumePercent = musicGainToPercent(prescription.audio.musicGain)
  const musicOff = prescription.audio.audioMode === 'cymatics'
  if (volumePercent > 0) rememberedPercent.current = volumePercent

  const status = !running ? 'Ready' : paused ? `Paused ${elapsedLabel}` : `Running ${elapsedLabel}`

  return (
    <div
      className={`absolute inset-0 z-50 transition-opacity duration-200 ${visible ? '' : 'pointer-events-none opacity-0 [&_*]:pointer-events-none'}`}
      data-testid="prime-runtime-chrome"
      ref={chromeRef}
    >
      <div className="pointer-events-auto absolute left-1/2 top-[max(12px,env(safe-area-inset-top))] flex w-[min(920px,calc(100%-24px))] -translate-x-1/2 flex-wrap items-center justify-center gap-2">
        <div className="rounded-full border border-white/10 bg-[rgba(3,7,14,0.48)] px-3.5 py-2 shadow-[0_18px_60px_rgba(0,0,0,0.26)] backdrop-blur-[22px]">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-white/80">
            Prime <span className="ml-2 font-medium normal-case tracking-normal text-white/75">{status}</span>
            {fullscreenNote ? <span className="mt-1 block font-medium normal-case tracking-normal text-white/75">{fullscreenNote}</span> : null}
          </p>
        </div>
        <div className="flex gap-1 rounded-full border border-white/10 bg-[rgba(3,7,14,0.48)] p-1 shadow-[0_18px_60px_rgba(0,0,0,0.26)] backdrop-blur-[22px]">
          <ChromeButton
            icon={fullscreen ? 'exit-fullscreen' : 'fullscreen'}
            label={fullscreen ? 'Exit Full' : 'Fullscreen'}
            onClick={() => {
              const root = document.querySelector('[data-prime-orientation]')
              if (!document.fullscreenElement && root instanceof HTMLElement) {
                void root.requestFullscreen().then(() => setFullscreenNote('')).catch(() => {
                  setFullscreenNote('Fullscreen is unavailable in this window.')
                })
              } else {
                void document.exitFullscreen().catch(() => {
                  setFullscreenNote('Fullscreen is unavailable in this window.')
                })
              }
            }}
          />
          <ChromeButton icon="agent" label="Agent" onClick={onToggleAgent} />
          <ChromeButton icon="exit" label="Exit" onClick={onExit} secondary />
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-[max(12px,env(safe-area-inset-bottom))] left-1/2 flex w-[min(920px,calc(100%-24px))] -translate-x-1/2 flex-wrap justify-center gap-1 rounded-2xl border border-white/10 bg-[rgba(3,7,14,0.48)] p-1 shadow-[0_18px_60px_rgba(0,0,0,0.26)] backdrop-blur-[22px]">
        <ChromeButton icon="controls" label="Return to session setup" onClick={() => { setPanel(null); onReturn() }} testId="prime-toolbar-setup" />
        <ChromeButton
          icon={!running || paused ? 'start' : 'pause'}
          label={!running ? 'Start' : paused ? 'Resume' : 'Pause'}
          onClick={() => {
            if (!running) onStart()
            else if (paused) onResume()
            else onPause()
          }}
        />
        <ChromeButton active={panel === 'rotation'} buttonRef={(node) => { buttonRefs.current.rotation = node }} icon="speed" label="Rotation" onClick={() => togglePanel('rotation')} testId="prime-toolbar-rotation" />
        <ChromeButton active={panel === 'filters'} buttonRef={(node) => { buttonRefs.current.filters = node }} icon="filters" label="Filters" onClick={() => togglePanel('filters')} testId="prime-toolbar-filters" />
        <ChromeButton active={panel === 'duration'} buttonRef={(node) => { buttonRefs.current.duration = node }} icon="duration" label="Duration" onClick={() => togglePanel('duration')} testId="prime-toolbar-duration" />
        <ChromeButton active={panel === 'amplify'} buttonRef={(node) => { buttonRefs.current.amplify = node }} icon="amplify" label="Amplification" onClick={() => togglePanel('amplify')} testId="prime-toolbar-amplify" />
        <ChromeButton active={panel === 'volume'} buttonRef={(node) => { buttonRefs.current.volume = node }} icon={volumePercent === 0 ? 'volume-muted' : 'volume'} label="Volume" onClick={() => togglePanel('volume')} testId="prime-toolbar-volume" />
        <ChromeButton active={panel === 'playback'} buttonRef={(node) => { buttonRefs.current.playback = node }} icon="audio" label="Playback" onClick={() => togglePanel('playback')} testId="prime-toolbar-playback" />
        <ChromeButton active={panel === 'photo'} buttonRef={(node) => { buttonRefs.current.photo = node }} icon="photo" label="Photo" onClick={() => togglePanel('photo')} testId="prime-toolbar-photo" />
        {viewer.handheld ? (
          <ChromeButton
            active={viewer.flipped}
            icon="rotate"
            label="Rotate"
            onClick={() => {
              viewer.toggleFlip()
              show()
            }}
          />
        ) : null}
      </div>

      {panel ? (
        <div
          aria-label={panel}
          className="pointer-events-auto absolute max-h-[min(70vh,520px)] overflow-y-auto rounded-3xl border border-white/12 bg-[rgba(3,7,14,0.72)] p-3.5 shadow-[0_24px_80px_rgba(0,0,0,0.34)] backdrop-blur-[24px]"
          data-panel={panel}
          data-testid="prime-toolbar-panel"
          ref={popoverRef}
          role="dialog"
          style={{ left: menuBox.left, bottom: menuBox.bottom, width: menuBox.width }}
        >
          {panel === 'rotation' ? (
            <OptionGrid
              title="Rotation"
              options={ROTATIONS.map((seconds) => ({
                active: prescription.rotationSeconds === seconds,
                label: `${seconds}s`,
                onClick: () => onPatch({ ...prescription, rotationSeconds: seconds }),
              }))}
            />
          ) : null}
          {panel === 'filters' ? (
            <OptionGrid
              title="Filters"
              options={ATMOSPHERE_IDS.map((id) => ({
                active: prescription.hexGrid.spectralPalette.join() === ATMOSPHERE_PALETTES[id].join(),
                label: id,
                onClick: () =>
                  onPatch({
                    ...prescription,
                    hexGrid: { ...prescription.hexGrid, spectralPalette: [...ATMOSPHERE_PALETTES[id]] },
                  }),
              }))}
            />
          ) : null}
          {panel === 'duration' ? (
            <OptionGrid
              title="Session Duration"
              options={[
                ...DURATIONS.map((minutes) => ({
                  active: !prescription.durationInfinite && prescription.durationMinutes === minutes,
                  label: `${minutes}m`,
                  onClick: () => onPatch({ ...prescription, durationMinutes: minutes, durationInfinite: false }),
                  testId: `prime-duration-${minutes}`,
                })),
                {
                  active: prescription.durationInfinite,
                  ariaLabel: 'Infinite',
                  label: '∞',
                  onClick: () => onPatch({ ...prescription, durationInfinite: true }),
                  symbol: true,
                  testId: 'prime-duration-infinite',
                },
              ]}
            />
          ) : null}
          {panel === 'amplify' ? (
            <div data-testid="prime-amplify-panel">
              <p className="text-[12px] font-black uppercase tracking-[0.16em] text-white/90">Amplification</p>
              {FRAME_CHANNELS.map((channel) => {
                const shown = shownPlaylistItem(prescription, channel, elapsedMs)
                return (
                  <div className="mt-3" key={channel}>
                    <p className="text-xs text-white/75">{channel} · {shown.sigilCode}</p>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {AMPS.map((level) => (
                        <button
                          aria-pressed={shown.amplification === level}
                          className={`min-h-11 min-w-11 rounded-full border text-xs ${shown.amplification === level ? 'border-[rgba(157,248,255,0.58)] bg-[rgba(157,248,255,0.14)]' : 'border-white/15'}`}
                          data-testid={`prime-amp-${channel}-${level}`}
                          key={level}
                          onClick={() => onPatch(withShownAmplification(prescription, channel, elapsedMs, level))}
                          type="button"
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          ) : null}
          {panel === 'volume' ? (
            <div data-gain={prescription.audio.musicGain} data-testid="prime-volume-panel">
              <p className="text-[12px] font-black uppercase tracking-[0.16em] text-white/90">Volume</p>
              <p className="mt-2 text-xs text-white/75" data-testid="prime-volume-readout">
                {musicOff ? 'Music is off. Cymatics are silent.' : `${volumePercent}%`}
              </p>
              <label className="mt-3 block min-h-11 text-xs">
                <span className="sr-only">Music volume</span>
                <input
                  aria-label="Music volume"
                  className="mt-1 h-11 w-full"
                  data-testid="prime-volume-slider"
                  max={100}
                  min={0}
                  onChange={(event) => onPatch(withMusicGain(prescription, percentToMusicGain(Number(event.target.value))))}
                  step={1}
                  type="range"
                  value={volumePercent}
                />
              </label>
              <button
                className="mt-3 min-h-11 rounded-full border border-white/15 px-3 text-xs"
                data-testid="prime-volume-mute"
                onClick={() => onPatch(withMusicGain(prescription, volumePercent === 0 ? percentToMusicGain(rememberedPercent.current || 70) : 0))}
                type="button"
              >
                {volumePercent === 0 ? 'Unmute' : 'Mute'}
              </button>
              {musicOff ? (
                <button
                  className="mt-2 min-h-11 rounded-full border border-white/15 px-3 text-xs"
                  onClick={() => togglePanel('playback')}
                  type="button"
                >
                  Choose playback
                </button>
              ) : null}
            </div>
          ) : null}
          {panel === 'playback' ? (
            <div>
              <OptionGrid
                title="Playback"
                options={PLAYBACK_CHOICES.map(({ choice, label }) => ({
                  active: playbackChoice(prescription) === choice,
                  label,
                  onClick: () => onPatch(withPlaybackChoice(prescription, choice)),
                  testId: `prime-playback-${choice}`,
                }))}
              />
              <p className="mt-2 text-[11px] text-white">Changing playback does not restart the session clock. Music hides the silent pattern. The figure, honeycomb, and Fibonacci field stay.</p>
              <MusicLibrary
                onChange={onPatch}
                onPreview={onPreview}
                onStopPreview={onStopPreview}
                prescription={prescription}
                previewId={previewId}
              />
              <OptionGrid
                title="Visual pattern"
                options={FREQUENCY_FORMULAS.map((formula) => ({
                  active: prescription.cymatics.formula === formula,
                  label: formula === 'demo-still' ? 'Still' : formula === 'demo-rise' ? 'Rise' : 'Warm',
                  onClick: () => onPatch({
                    ...prescription,
                    cymatics: { ...prescription.cymatics, formula },
                    audio: { ...prescription.audio, frequencyFormula: formula },
                  }),
                  testId: `prime-pattern-${formula === 'demo-still' ? 'still' : formula === 'demo-rise' ? 'rise' : 'warm'}`,
                }))}
              />
              <p className="mt-2 text-[11px] text-white">Still, Rise, and Warm change the silent pattern. They do not play a tone or move the clock.</p>
              <label className="mt-3 block min-h-11 text-xs">
                Pattern intensity {prescription.cymatics.patternResponse.toFixed(2)}
                <input
                  className="mt-1 h-11 w-full"
                  data-testid="prime-pattern-response"
                  max={1}
                  min={0}
                  onChange={(event) => onPatch({
                    ...prescription,
                    cymatics: { ...prescription.cymatics, patternResponse: Number(event.target.value) },
                  })}
                  step={0.05}
                  type="range"
                  value={prescription.cymatics.patternResponse}
                />
              </label>
              <OptionGrid
                title="Visualizer speed"
                options={CYMATIC_TEMPOS.map((tempo) => ({
                  active: prescription.cymatics.tempo === tempo,
                  label: CYMATIC_TEMPO_LABELS[tempo],
                  onClick: () => onPatch({
                    ...prescription,
                    cymatics: { ...prescription.cymatics, tempo },
                  }),
                  testId: `prime-cymatic-tempo-${tempo}`,
                }))}
              />
              <p className="mt-2 text-[11px] text-white">Subtle drifts slowly. Pulse is fast and bright. Oscillate moves out and back. The speed below sets how quickly. The session clock stays put.</p>
              <label className="mt-3 block min-h-11 text-xs">
                Speed {prescription.cymatics.motion.toFixed(2)}
                <input
                  className="mt-1 h-11 w-full"
                  data-testid="prime-cymatic-motion"
                  max={1}
                  min={0}
                  onChange={(event) => onPatch({
                    ...prescription,
                    cymatics: { ...prescription.cymatics, motion: Number(event.target.value) },
                  })}
                  step={0.05}
                  type="range"
                  value={prescription.cymatics.motion}
                />
              </label>
              <div className="mt-4 border-t border-white/10 pt-3">
                <GlyphLifeControls
                  hex={prescription.hexGrid}
                  onChange={(patch) => onPatch({ ...prescription, hexGrid: { ...prescription.hexGrid, ...patch } })}
                />
              </div>
              {PRIME_CELLULAR_FLOW_ENABLED ? (
              <label className="mt-3 block min-h-11 text-xs">
                Cellular flow
                <select
                  className="mt-1 min-h-11 w-full rounded-xl bg-white/10 p-2"
                  data-testid="prime-flow-intensity-live"
                  onChange={(event) => onPatch({
                    ...prescription,
                    fibonacciFlow: {
                      ...prescription.fibonacciFlow,
                      enabled: event.target.value !== 'off',
                      flowIntensity: event.target.value === 'off' ? prescription.fibonacciFlow.flowIntensity : event.target.value as PrimePrescription['fibonacciFlow']['flowIntensity'],
                    },
                  })}
                  value={prescription.fibonacciFlow.enabled ? prescription.fibonacciFlow.flowIntensity : 'off'}
                >
                  <option value="off">Off</option>
                  <option value="subtle">Subtle</option>
                  <option value="balanced">Balanced</option>
                  <option value="active">Active</option>
                </select>
              </label>
              ) : null}
              <label className="mt-3 block min-h-11 text-xs">
                Opacity {prescription.cymatics.opacity.toFixed(2)}
                <input
                  className="mt-1 h-11 w-full"
                  data-testid="prime-cymatic-opacity"
                  max={0.5}
                  min={0.2}
                  onChange={(event) => onPatch({
                    ...prescription,
                    cymatics: { ...prescription.cymatics, opacity: Number(event.target.value) },
                  })}
                  step={0.02}
                  type="range"
                  value={prescription.cymatics.opacity}
                />
              </label>
            </div>
          ) : null}
          {panel === 'photo' ? (
            <div className="max-h-[70vh] overflow-y-auto">
              <p className="mb-3 text-[12px] font-black uppercase tracking-[0.16em] text-white/90">Your Appearance</p>
              <FaceStudio
                appliedUrl={faceUrl}
                avatar={prescription.homunculus.avatar}
                errorMessage={errorMessage}
                onApply={onFaceApplied}
                onAvatar={(avatar) => {
                  const face = prescription.homunculus.faces[avatar]
                  onPatch({
                    ...prescription,
                    homunculus: { ...prescription.homunculus, avatar, scale: face.scale, offsetX: face.offsetX, offsetY: face.offsetY },
                  })
                }}
                onCroppingChange={setCropping}
                onRemember={onRemember}
                onRemove={onFaceRemoved}
                pose={pose}
                remember={remember}
                savedMessage={savedMessage}
                sourceUrl={sourceUrl}
              />
              {cropping || !faceUrl ? null : (
              <label className="mt-4 flex min-h-11 items-center gap-2 text-xs">
                <input
                  checked={prescription.homunculus.showFace}
                  className="h-11 w-11"
                  data-testid="prime-live-show-face"
                  onChange={(event) => onPatch({ ...prescription, homunculus: { ...prescription.homunculus, showFace: event.target.checked } })}
                  type="checkbox"
                />
                Show My Face
              </label>
              )}
              {cropping ? null : (
              <label className="mt-2 flex min-h-11 items-center gap-2 text-xs">
                <input
                  checked={prescription.homunculus.showBody}
                  className="h-11 w-11"
                  data-testid="prime-live-show-body"
                  onChange={(event) => onPatch({ ...prescription, homunculus: { ...prescription.homunculus, showBody: event.target.checked } })}
                  type="checkbox"
                />
                Show Body Figure
              </label>
              )}
              {!prescription.homunculus.showBody ? (
                <p className="mt-1 text-xs text-white">The face is placed on the body figure. Hiding the body also hides the face.</p>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function ChromeButton({
  active = false,
  ariaLabel,
  buttonRef,
  choice = false,
  disabled = false,
  disabledReason,
  icon,
  label,
  onClick,
  secondary = false,
  symbol = false,
  testId,
}: {
  active?: boolean
  ariaLabel?: string
  buttonRef?: (node: HTMLButtonElement | null) => void
  choice?: boolean
  disabled?: boolean
  disabledReason?: string
  icon?: GlyphName
  label: string
  onClick: () => void
  secondary?: boolean
  symbol?: boolean
  testId?: string
}) {
  return (
    <button
      aria-disabled={disabled || undefined}
      aria-expanded={icon ? active || undefined : undefined}
      aria-label={ariaLabel ?? label}
      aria-pressed={active || undefined}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border leading-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9df8ff] ${
        icon ? 'h-11 w-11' : symbol ? 'px-3 text-lg font-normal normal-case tracking-normal' : 'px-3 text-xs font-bold uppercase tracking-[0.06em]'
      } ${
        active
          ? 'border-[rgba(157,248,255,0.9)] bg-[rgba(157,248,255,0.22)] text-white'
          : choice
            ? 'border-white/55 bg-white/12 text-white hover:bg-white/20'
            : 'border-white/15 bg-[rgba(3,7,14,0.48)] text-white hover:bg-white/10'
      } ${secondary ? 'text-white' : ''} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
      data-testid={testId}
      data-toolbar-button="true"
      disabled={disabled}
      onClick={onClick}
      onKeyDown={(event) => {
        if (disabled) return
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onClick()
      }}
      ref={buttonRef}
      title={disabled ? disabledReason : ariaLabel}
      type="button"
    >
      {icon ? <Glyph name={icon} /> : label}
    </button>
  )
}

type GlyphName =
  | 'agent'
  | 'amplify'
  | 'audio'
  | 'controls'
  | 'duration'
  | 'exit'
  | 'exit-fullscreen'
  | 'filters'
  | 'fullscreen'
  | 'pause'
  | 'photo'
  | 'rotate'
  | 'speed'
  | 'start'
  | 'volume'
  | 'volume-muted'

function Glyph({ name }: { name: GlyphName }) {
  const props = {
    'aria-hidden': true as const,
    className: 'h-[15px] w-[15px] shrink-0',
    fill: 'none',
    stroke: 'currentColor',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.8,
    viewBox: '0 0 24 24',
  }
  if (name === 'agent') {
    return (
      <svg {...props}>
        <path d="M6 8h12v9H6z" />
        <path d="M9 12h6M12 8V5" />
      </svg>
    )
  }
  if (name === 'start') {
    return (
      <svg {...props}>
        <path d="M8 6.5v11l9.5-5.5z" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (name === 'pause') {
    return (
      <svg {...props}>
        <path d="M8 6h3v12H8zM13 6h3v12h-3z" fill="currentColor" stroke="none" />
      </svg>
    )
  }
  if (name === 'speed') {
    return (
      <svg {...props}>
        <path d="M5 16a7 7 0 1 1 14 0" />
        <path d="M12 16l4-4" />
      </svg>
    )
  }
  if (name === 'filters') {
    return (
      <svg {...props}>
        <path d="M4 7h16M4 12h16M4 17h16" />
        <circle cx="8" cy="7" fill="currentColor" r="1.6" stroke="none" />
        <circle cx="15" cy="12" fill="currentColor" r="1.6" stroke="none" />
        <circle cx="10" cy="17" fill="currentColor" r="1.6" stroke="none" />
      </svg>
    )
  }
  if (name === 'duration') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="7" />
        <path d="M12 8.5V12l2.5 2" />
      </svg>
    )
  }
  if (name === 'amplify') {
    return (
      <svg {...props}>
        <rect height="14" rx="2" width="18" x="3" y="5" />
        <path d="M7 12h10" />
      </svg>
    )
  }
  if (name === 'volume' || name === 'volume-muted') {
    return (
      <svg {...props}>
        <path d="M4 10v4h3l4 3V7L7 10H4" />
        {name === 'volume-muted' ? <path d="M16 9l4 6M20 9l-4 6" /> : <path d="M15 9.5a3.2 3.2 0 0 1 0 5M17.2 7.2a6 6 0 0 1 0 9.6" />}
      </svg>
    )
  }
  if (name === 'audio') {
    return (
      <svg {...props}>
        <path d="M9 17V7l9-2v10" />
        <circle cx="7.5" cy="17" r="2" />
        <circle cx="16.5" cy="15" r="2" />
      </svg>
    )
  }
  if (name === 'photo') {
    return (
      <svg {...props}>
        <path d="M5 8h3l1.5-2h5L16 8h3v9H5z" />
        <circle cx="12" cy="12.5" r="2.4" />
      </svg>
    )
  }
  if (name === 'controls') {
    return (
      <svg {...props}>
        <path d="M5 5h5v14H5z" />
        <path d="M13 8h6M13 12h6M13 16h4" />
      </svg>
    )
  }
  if (name === 'fullscreen') {
    return (
      <svg {...props}>
        <path d="M8 4H4v4M16 4h4v4M20 16v4h-4M4 16v4h4" />
      </svg>
    )
  }
  if (name === 'exit-fullscreen') {
    return (
      <svg {...props}>
        <path d="M4 8h4V4M16 4v4h4M20 16h-4v4M8 20v-4H4" />
      </svg>
    )
  }
  if (name === 'exit') {
    return (
      <svg {...props}>
        <path d="M7 7l10 10M17 7L7 17" />
      </svg>
    )
  }
  return (
    <svg {...props}>
      <rect height="14" rx="1.5" width="8" x="7" y="5" />
      <path d="M16.5 8.5a5 5 0 0 1 0 7" />
      <path d="M16.5 8.5h3.2V5.3" />
    </svg>
  )
}

function OptionGrid({
  options,
  title,
}: {
  options: Array<{ active: boolean; ariaLabel?: string; disabled?: boolean; disabledReason?: string; label: string; onClick: () => void; symbol?: boolean; testId?: string }>
  title: string
}) {
  return (
    <div className="mt-3">
      <p className="mb-3 text-[12px] font-black uppercase tracking-[0.16em] text-white">{title}</p>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <ChromeButton
            active={option.active}
            ariaLabel={option.ariaLabel}
            choice
            disabled={option.disabled}
            disabledReason={option.disabledReason}
            key={option.label}
            label={option.label}
            onClick={option.onClick}
            symbol={option.symbol}
            testId={option.testId}
          />
        ))}
      </div>
    </div>
  )
}
