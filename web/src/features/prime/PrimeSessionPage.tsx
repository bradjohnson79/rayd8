import { RedirectToSignIn, useAuth } from '@clerk/react'
import Hls from 'hls.js'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { publishedPilotSigils, type PilotSigil } from '../../../../api/src/modules/prime/core/catalog.ts'
import { createDefaultPrescription, FACE_OVAL, primePrescriptionSchema, type PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { answersFromMessage, appliedChangeNotice, applyApproach, randomPrescription, undoPlaybackNotice } from '../../../../api/src/modules/prime/core/sessionCompose.ts'
import { apiRequest } from '../../services/api'
import { PrimeSpatialAudioEngine, sessionPlaysMusic } from './audioEngine'
import { AuroraLayer, HomunculusStage, PerimeterGlyphs } from './layers/StageChrome'
import { AssumptionFrames } from './layers/AssumptionFrames'
import { CymaticsCanvas } from './layers/CymaticsCanvas'
import { PRIME_CELLULAR_FLOW_ENABLED } from '../../../../api/src/modules/prime/core/cellularFlow.ts'
import { FibonacciCanvas } from './layers/FibonacciCanvas'
import { HexGlyphCanvas } from './layers/HexGlyphCanvas'
import { PrimeLandscapeLock } from './PrimeLandscapeLock'
import { PrimeRuntimeChrome } from './PrimeRuntimeChrome'
import { PrimeAgentPanel } from './PrimeAgentPanel'
import { PrimeConversation, type TranscriptItem } from './PrimeConversation'
import { emptyAnswers, nextTopic, PrimeComposer, type ComposerAnswers, type GuideTopic } from './PrimeComposer'
import { AppearanceCard, PrimeControlPanel, type PublishedSigil, type SavedSessionSummary } from './PrimeControlPanel'
import { AppearanceStoreError, appearanceFailureMessage, carriesFacialImage, deleteAppearance, readAppearance, writeAppearance } from './appearanceStore'
import type { ConfirmedCrop } from './FaceStudio'
import { DEFAULT_CROP, type CropTransform } from './faceCrop'
import { withStoredFaceFrames, writeStoredFaceFrames } from './faceFrames'
import { isPrimeClientEnabled } from './primeFlag'
import { resolvePrimeAccessDecision } from './primeAccess'
import { getMe } from '../../services/me'
import { useAuthReadiness } from '../auth/useAuthReadiness'
import type { PlanTier } from '../../app/types'

function mountedPrimeAudio(current: HTMLAudioElement | null, label: string) {
  if (current?.isConnected) return current
  current?.remove()
  const element = document.createElement('audio')
  element.crossOrigin = 'anonymous'
  element.preload = 'auto'
  element.setAttribute('aria-hidden', 'true')
  element.dataset.primeMusic = label
  document.body.appendChild(element)
  return element
}

function openPrimeStream(element: HTMLAudioElement, url: string) {
  const stream = new Hls({
    backBufferLength: 90,
    enableWorker: true,
    lowLatencyMode: false,
    maxBufferLength: 40,
    maxMaxBufferLength: 120,
  })
  stream.loadSource(url)
  stream.attachMedia(element)
  return new Promise<Hls>((resolve, reject) => {
    let settled = false
    stream.once(Hls.Events.MANIFEST_PARSED, () => {
      if (settled) return
      settled = true
      resolve(stream)
    })
    stream.on(Hls.Events.ERROR, (_event, data) => {
      if (!data?.fatal || settled) return
      settled = true
      stream.destroy()
      reject(new Error('Allowlisted music did not start.'))
    })
  })
}
import { useSessionClock } from './useSessionClock'

function devElapsedMs() {
  if (!isPrimeClientEnabled() || import.meta.env.PROD) {
    return null
  }
  const raw = new URLSearchParams(window.location.search).get('primeElapsed')
  if (raw === null) {
    return null
  }
  const seconds = Number(raw)
  return Number.isFinite(seconds) ? seconds * 1000 : null
}

function formatClock(elapsedMs: number) {
  const total = Math.floor(elapsedMs / 1000)
  const minutes = Math.floor(total / 60)
  const seconds = total % 60
  return `${minutes}:${seconds.toString().padStart(2, '0')}`
}

export function PrimeSessionPage() {
  const navigate = useNavigate()
  const adminPreview = useLocation().pathname === '/admin/prime'
  const { getToken, isLoaded, isSignedIn, userId } = useAuth()
  const { getTokenSafe, status: authStatus } = useAuthReadiness()
  const [accountPlan, setAccountPlan] = useState<PlanTier | null>(null)
  const [accountPlanChecked, setAccountPlanChecked] = useState(false)
  const clock = useSessionClock(devElapsedMs())
  const audio = useRef<PrimeSpatialAudioEngine | null>(null)
  const music = useRef<Hls | null>(null)
  const initial = useMemo(() => withStoredFaceFrames(createDefaultPrescription()), [])
  const [applied, setApplied] = useState<PrimePrescription>(initial)
  const [draft, setDraft] = useState<PrimePrescription>(initial)
  const [faceUrl, setFaceUrl] = useState<string | null>(null)
  const [sourceUrl, setSourceUrl] = useState<string | null>(null)
  const [pose, setPose] = useState<CropTransform | null>(null)
  const [remember, setRemember] = useState(false)
  const [savedMessage, setSavedMessage] = useState('')
  const [appearanceError, setAppearanceError] = useState('')
  const [appearanceReady, setAppearanceReady] = useState(false)
  const ownedUrls = useRef<string[]>([])
  const blobs = useRef<{ crop: Blob | null; source: Blob | null }>({ crop: null, source: null })
  const rememberRef = useRef(false)
  const appearanceMeta = useRef({
    avatar: initial.homunculus.avatar,
    showFace: initial.homunculus.showFace,
    showBody: initial.homunculus.showBody,
    transform: DEFAULT_CROP,
    viewportWidth: 0,
    viewportHeight: 0,
  })
  const faceChoice = useRef<'unset' | 'on' | 'off'>('unset')
  const [panelOpen, setPanelOpen] = useState(false)
  const [view, setView] = useState<'composer' | 'session'>('composer')
  const [answers, setAnswers] = useState<ComposerAnswers>(emptyAnswers)
  const [items, setItems] = useState<TranscriptItem[]>([{ id: 'welcome', kind: 'welcome' }])
  const [pendingProposal, setPendingProposal] = useState<PrimePrescription | null>(null)
  const [confirmReplace, setConfirmReplace] = useState(false)
  const [sessionReady, setSessionReady] = useState(false)
  const [chatBusy, setChatBusy] = useState(false)
  const itemId = useRef(1)
  const guidingRef = useRef(false)
  const answersRef = useRef(answers)
  const [manualOpen, setManualOpen] = useState(false)
  const [uploadRequest, setUploadRequest] = useState(0)
  const [agentOpen, setAgentOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [revision, setRevision] = useState(0)
  const revisionRef = useRef(0)
  const [previousApplied, setPreviousApplied] = useState<PrimePrescription | null>(null)
  const [heldPlaylists, setHeldPlaylists] = useState<{ at: number; playlists: PrimePrescription['playlists'] } | null>(null)
  const placingFace = false
  const [notice, setNotice] = useState('Edit the draft, then apply it to the session.')
  const startingRef = useRef(false)
  const playbackRef = useRef(false)
  const musicElement = useRef<HTMLAudioElement | null>(null)
  const loadedTrack = useRef<string | null>(null)
  const musicTicket = useRef(0)
  const previewElement = useRef<HTMLAudioElement | null>(null)
  const previewHls = useRef<Hls | null>(null)
  const previewRestore = useRef(false)
  const [previewId, setPreviewId] = useState<string | null>(null)
  const syncMusicRef = useRef<(prescription: PrimePrescription) => Promise<void>>(async () => undefined)
  const prepareMusicRef = useRef<(prescription: PrimePrescription) => Promise<void>>(async () => undefined)
  const musicUnlockRef = useRef<(() => void) | null>(null)
  const [saved, setSaved] = useState<SavedSessionSummary[]>([])
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )
  const dirty = JSON.stringify(draft) !== JSON.stringify(applied)
  revisionRef.current = revision
  answersRef.current = answers
  const searchSigils = useCallback(async (query: string, domain: keyof PrimePrescription['playlists']) => {
    const token = await getToken()
    const collected: PublishedSigil[] = []
    let offset = 0
    let total = 1
    while (offset < total && offset < 400) {
      const params = new URLSearchParams({ q: query, domain, offset: String(offset), limit: '100' })
      const result = await apiRequest<{ sigils: PublishedSigil[]; total: number }>(`/v1/prime/sigils/selectable?${params}`, { method: 'GET' }, token)
      collected.push(...result.sigils)
      total = result.total
      if (result.sigils.length === 0) {
        break
      }
      offset += result.sigils.length
    }
    return collected
  }, [getToken])

  useEffect(() => {
    return () => {
      previewHls.current?.destroy()
      previewElement.current?.pause()
      music.current?.destroy()
      audio.current?.stop()
    }
  }, [])

  useEffect(() => {
    if (!isLoaded) return
    let cancel = false
    for (const url of ownedUrls.current) URL.revokeObjectURL(url)
    ownedUrls.current = []
    blobs.current = { crop: null, source: null }
    setFaceUrl(null)
    setSourceUrl(null)
    setPose(null)
    setRemember(false)
    rememberRef.current = false
    setSavedMessage('')
    setAppearanceError('')
    if (!isSignedIn || !userId) {
      setAppearanceReady(true)
      return
    }
    setAppearanceReady(false)
    void readAppearance(userId)
      .then((result) => {
        if (cancel) return
        const record = result.record
        if (result.problem && result.problem !== 'missing-source' && result.problem !== 'missing-crop') {
          setAppearanceError(appearanceFailureMessage(result.problem))
        }
        if (!record) {
          setAppearanceReady(true)
          return
        }
        rememberRef.current = true
        setRemember(true)
        appearanceMeta.current = {
          avatar: record.avatar,
          showFace: record.showFace,
          showBody: record.showBody,
          transform: { zoom: record.zoom, offsetX: record.offsetX, offsetY: record.offsetY },
          viewportWidth: record.viewportWidth,
          viewportHeight: record.viewportHeight,
        }
        if (record.crop) {
          const cropUrl = URL.createObjectURL(record.crop)
          ownedUrls.current.push(cropUrl)
          blobs.current.crop = record.crop
          setFaceUrl(cropUrl)
          faceChoice.current = record.showFace ? 'on' : 'off'
        }
        if (record.source) {
          const nextSource = URL.createObjectURL(record.source)
          ownedUrls.current.push(nextSource)
          blobs.current.source = record.source
          setSourceUrl(nextSource)
          setPose(appearanceMeta.current.transform)
        } else if (result.problem === 'missing-source') {
          setAppearanceError(appearanceFailureMessage('missing-source'))
        }
        if (result.problem === 'missing-crop') setAppearanceError(appearanceFailureMessage('missing-crop'))
        const apply = (recipe: PrimePrescription) => ({
          ...recipe,
          homunculus: {
            ...recipe.homunculus,
            avatar: record.avatar,
            showFace: record.showFace,
            showBody: record.showBody,
          },
        })
        setDraft(apply)
        setApplied(apply)
        setAppearanceReady(true)
      })
      .catch((error: unknown) => {
        if (cancel) return
        setAppearanceError(appearanceFailureMessage(error instanceof AppearanceStoreError ? error.problem : 'unavailable'))
        setAppearanceReady(true)
      })
    return () => {
      cancel = true
      for (const url of ownedUrls.current) URL.revokeObjectURL(url)
      ownedUrls.current = []
    }
  }, [isLoaded, isSignedIn, userId])

  useEffect(() => {
    if (clock.running && clock.paused) {
      void audio.current?.suspend()
    }
  }, [clock.paused, clock.running])

  useEffect(() => {
    if (!clock.running) {
      return
    }
    const engine = audio.current
    engine?.setMusicGain(applied.audio.musicGain)
    const stage = document.querySelector('[data-testid=prime-stage]')
    if (stage instanceof HTMLElement) {
      stage.dataset.audioGraph = JSON.stringify(engine?.describeGraph() ?? {
        oscillatorCount: 0,
        hasAnalyser: false,
        analyserFeedsDestination: false,
        musicRoute: 'none',
        contextState: 'closed',
        contextsOpened: 0,
      })
    }
  }, [
    applied.audio.audioMode,
    applied.audio.musicGain,
    applied.cymatics.enabled,
    clock.running,
  ])

  useEffect(() => {
    if (!clock.running || startingRef.current) return
    let cancelled = false
    void syncMusicRef.current(applied).catch((error: unknown) => {
      if (cancelled) return
      if (sessionPlaysMusic(applied.audio.audioMode)) musicDidNotStart(error)
    })
    return () => {
      cancelled = true
    }
  }, [applied.audio.audioMode, applied.audio.musicId, applied.audio.musicLoop, clock.paused, clock.running])

  useEffect(() => {
    if (!isLoaded || !isSignedIn || clock.running || !sessionPlaysMusic(applied.audio.audioMode)) return
    let cancelled = false
    void prepareMusicRef.current(applied).catch(() => {
      if (cancelled) return
    })
    return () => {
      cancelled = true
    }
  }, [isLoaded, isSignedIn, applied.audio.audioMode, applied.audio.musicId, applied.audio.musicLoop, clock.running])

  useEffect(() => () => {
    const unlock = musicUnlockRef.current
    if (unlock) {
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      musicUnlockRef.current = null
    }
    musicElement.current?.remove()
    previewElement.current?.remove()
  }, [])

  useEffect(() => {
    if (!clock.running || clock.paused || devElapsedMs() !== null) {
      return
    }
    if (!applied.durationInfinite && clock.elapsed >= applied.durationMinutes * 60_000) {
      stopPlayback()
      setNotice('The session reached its duration.')
    }
  }, [applied.durationInfinite, applied.durationMinutes, clock.elapsed, clock.end, clock.paused, clock.running])

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const publish = () => {
      const report = audio.current?.describeSignal() ?? null
      ;(window as Window & { __primeAudioDiagnostics?: unknown }).__primeAudioDiagnostics = report
    }
    publish()
    const timer = window.setInterval(publish, 200)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (import.meta.env.PROD || !isPrimeClientEnabled()) {
      return
    }
    const publish = () => {
      const engine = audio.current
      ;(window as Window & { __primeCert?: Record<string, unknown> }).__primeCert = {
        state: engine?.state ?? 'closed',
        contextsOpened: engine?.contextsOpened ?? 0,
        musicElements: engine?.musicElementsAttached ?? 0,
        musicPaused: engine?.musicPaused ?? null,
        lastResumeError: engine?.lastResumeError ?? null,
      }
    }
    publish()
    const timer = window.setInterval(publish, 200)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!heldPlaylists || clock.elapsed < heldPlaylists.at) {
      return
    }
    setApplied((current) => ({ ...current, playlists: heldPlaylists.playlists }))
    setHeldPlaylists(null)
  }, [clock.elapsed, heldPlaylists])

  useEffect(() => {
    if (!isSignedIn) {
      return
    }
    void refreshSaved()
  }, [isSignedIn])

  useEffect(() => {
    if (adminPreview || authStatus !== 'signed-in') {
      setAccountPlan(null)
      setAccountPlanChecked(false)
      return
    }

    let cancelled = false

    async function verifyPlan() {
      const tokenResult = await getTokenSafe()
      if (!tokenResult.token) {
        if (!cancelled) {
          setAccountPlan(null)
          setAccountPlanChecked(true)
        }
        return
      }

      try {
        const response = await getMe(tokenResult.token)
        if (!cancelled) {
          setAccountPlan(response.user?.plan ?? null)
          setAccountPlanChecked(true)
        }
      } catch {
        if (!cancelled) {
          setAccountPlan(null)
          setAccountPlanChecked(true)
        }
      }
    }

    setAccountPlanChecked(false)
    void verifyPlan()

    return () => {
      cancelled = true
    }
  }, [adminPreview, authStatus, getTokenSafe])

  async function refreshSaved() {
    try {
      const token = await getToken()
      const result = await apiRequest<{ sessions: SavedSessionSummary[] }>('/v1/prime/sessions', { method: 'GET' }, token)
      setSaved(result.sessions)
    } catch {
      setSaved([])
    }
  }

  if (!isLoaded) {
    return <div className="min-h-screen bg-[#070b10]" />
  }

  if (!isSignedIn) {
    return <RedirectToSignIn redirectUrl="/prime" />
  }

  const primeAccess = adminPreview
    ? 'launch'
    : resolvePrimeAccessDecision({
        authStatus,
        dbBackedPlan: accountPlan,
        dbPlanChecked: accountPlanChecked,
      })

  if (!adminPreview && primeAccess === 'loading') {
    return <div className="min-h-screen bg-[#070b10]" />
  }

  if (!adminPreview && primeAccess !== 'launch') {
    return <Navigate replace to="/subscription?plan=amrita" />
  }

  async function attachAllowlistedMusic(engine: PrimeSpatialAudioEngine, element: HTMLAudioElement, prescription: PrimePrescription, play = true) {
    const ticket = ++musicTicket.current
    const token = await getToken()
    const playback = await apiRequest<{ signed_url?: string; assetId?: string }>(
      `/v1/prime/music-token?assetId=${encodeURIComponent(prescription.audio.musicId)}`,
      { method: 'GET' },
      token,
    )
    if (ticket !== musicTicket.current) return
    if (!playback.signed_url || (playback.assetId && playback.assetId !== prescription.audio.musicId)) {
      throw new Error('Allowlisted music is unavailable.')
    }
    if (loadedTrack.current && loadedTrack.current !== prescription.audio.musicId) {
      await engine.fadeMusic(0)
    }
    if (ticket !== musicTicket.current) return
    music.current?.destroy()
    music.current = null
    element.loop = prescription.audio.musicLoop
    if (Hls.isSupported()) {
      music.current = await openPrimeStream(element, playback.signed_url)
    } else {
      element.src = playback.signed_url
    }
    if (ticket !== musicTicket.current) return
    await engine.resumeContext()
    engine.attachMusic(element, prescription)
    loadedTrack.current = prescription.audio.musicId
    if (!play) {
      element.pause()
      return
    }
    await element.play()
    await engine.fadeMusic(prescription.audio.musicGain)
  }

  function releaseStartup() {
    startingRef.current = false
  }

  function stopPreview(restore: boolean) {
    previewHls.current?.destroy()
    previewHls.current = null
    if (previewElement.current) {
      previewElement.current.pause()
      previewElement.current.src = ''
    }
    setPreviewId(null)
    const session = musicElement.current
    if (restore && previewRestore.current && session && sessionPlaysMusic(applied.audio.audioMode) && clock.running && !clock.paused) {
      void session.play().catch(() => undefined)
    }
    previewRestore.current = false
  }

  async function previewTrack(musicId: string) {
    if (previewId === musicId) {
      stopPreview(true)
      return
    }
    stopPreview(false)
    const session = musicElement.current
    if (session && !session.paused) {
      previewRestore.current = true
      audio.current?.pauseMusic()
      if (!audio.current) session.pause()
    }
    const token = await getToken()
    const playback = await apiRequest<{ signed_url?: string; assetId?: string }>(
      `/v1/prime/music-token?assetId=${encodeURIComponent(musicId)}`,
      { method: 'GET' },
      token,
    )
    if (!playback.signed_url || playback.assetId !== musicId) {
      setNotice('That soundtrack could not be previewed.')
      if (previewRestore.current) stopPreview(true)
      return
    }
    const element = mountedPrimeAudio(previewElement.current, 'preview')
    previewElement.current = element
    element.loop = false
    element.volume = applied.audio.musicGain
    if (Hls.isSupported()) {
      previewHls.current = await openPrimeStream(element, playback.signed_url)
    } else {
      element.src = playback.signed_url
    }
    await element.play()
    setPreviewId(musicId)
    setNotice('Preview is playing. The session clock is unchanged.')
  }

  function stopPlayback() {
    playbackRef.current = false
    releaseStartup()
    clearMusicUnlock()
    stopPreview(false)
    loadedTrack.current = null
    music.current?.destroy()
    music.current = null
    if (musicElement.current) {
      musicElement.current.pause()
      musicElement.current.src = ''
      musicElement.current = null
    }
    audio.current?.stop()
    clock.end()
  }

  syncMusicRef.current = async (prescription) => {
    if (!clock.running) return
    const wants = sessionPlaysMusic(prescription.audio.audioMode)
    if (!wants) {
      const element = musicElement.current
      if (element && !element.paused) {
        await audio.current?.fadeMusic(0)
        audio.current?.pauseMusic()
      }
      return
    }
    const engine = audio.current && audio.current.state !== 'closed' ? audio.current : new PrimeSpatialAudioEngine()
    audio.current = engine
    if (engine.state === 'closed') engine.start(prescription)
    const media = mountedPrimeAudio(musicElement.current, 'session')
    media.crossOrigin = 'anonymous'
    media.loop = prescription.audio.musicLoop
    musicElement.current = media
    const same = loadedTrack.current === prescription.audio.musicId && Boolean(media.src || music.current)
    if (!same) {
      stopPreview(false)
      await attachAllowlistedMusic(engine, media, prescription, !clock.paused)
      clearMusicUnlock()
      return
    }
    if (clock.paused) {
      media.pause()
      return
    }
    if (media.paused) {
      await media.play()
      await engine.fadeMusic(prescription.audio.musicGain)
    }
    clearMusicUnlock()
  }

  prepareMusicRef.current = async (prescription) => {
    if (clock.running || !sessionPlaysMusic(prescription.audio.audioMode)) return
    if (loadedTrack.current === prescription.audio.musicId && (musicElement.current?.src || music.current)) return
    const engine = audio.current && audio.current.state !== 'closed' ? audio.current : new PrimeSpatialAudioEngine()
    audio.current = engine
    const element = mountedPrimeAudio(musicElement.current, 'session')
    element.crossOrigin = 'anonymous'
    musicElement.current = element
    await attachAllowlistedMusic(engine, element, prescription, false)
  }

  function clearMusicUnlock() {
    const unlock = musicUnlockRef.current
    if (!unlock) return
    window.removeEventListener('pointerdown', unlock, true)
    window.removeEventListener('keydown', unlock, true)
    musicUnlockRef.current = null
  }

  function armMusicUnlock() {
    if (musicUnlockRef.current || !clock.running || !sessionPlaysMusic(applied.audio.audioMode)) return
    const retry = () => {
      clearMusicUnlock()
      void enableMusic()
    }
    musicUnlockRef.current = retry
    window.addEventListener('pointerdown', retry, true)
    window.addEventListener('keydown', retry, true)
  }

  function musicDidNotStart(error: unknown) {
    const blocked = error instanceof DOMException && (error.name === 'NotAllowedError' || error.name === 'NotSupportedError')
    if (!blocked && error instanceof Error) setNotice(`${error.message} The visuals are running.`)
    armMusicUnlock()
  }

  async function finishMusic(engine: PrimeSpatialAudioEngine, element: HTMLAudioElement, prescription: PrimePrescription) {
    try {
      await attachAllowlistedMusic(engine, element, prescription)
      clearMusicUnlock()
      setNotice(prescription.cymatics.enabled ? 'Music is playing with the silent pattern. The session clock was not restarted.' : 'Music is playing. The cymatic pattern stays silent.')
    } catch (error) {
      musicDidNotStart(error)
    } finally {
      releaseStartup()
    }
  }

  function startSession() {
    if (playbackRef.current || startingRef.current || clock.running) {
      setView('session')
      return
    }
    const parsed = primePrescriptionSchema.safeParse(applied)
    if (!parsed.success) {
      setNotice('The applied session is not valid. Playback did not start.')
      return
    }
    if (dirty) {
      setNotice('Apply the session before starting. Playback did not start.')
      return
    }
    if (!appearanceReady) {
      setNotice('Appearance is still loading. Playback did not start.')
      return
    }
    playbackRef.current = true
    startingRef.current = true
    setView('session')
    if (sessionPlaysMusic(parsed.data.audio.audioMode)) {
      const existing = audio.current
      const engine = existing && existing.state !== 'closed' ? existing : new PrimeSpatialAudioEngine()
      audio.current = engine
      engine.start(parsed.data)
      const element = mountedPrimeAudio(musicElement.current, 'session')
      element.crossOrigin = 'anonymous'
      musicElement.current = element
      clock.start()
      const ready = loadedTrack.current === parsed.data.audio.musicId && Boolean(element.src || music.current)
      if (ready) {
        engine.attachMusic(element, parsed.data)
        void engine.resumeContext().then(() => {
          if (engine.state === 'running') engine.attachMusic(element, parsed.data)
        })
        void element.play()
          .then(() => engine.fadeMusic(parsed.data.audio.musicGain))
          .then(() => {
            clearMusicUnlock()
            setNotice(parsed.data.cymatics.enabled ? 'Music is playing with the silent pattern. The session clock was not restarted.' : 'Music is playing. The cymatic pattern stays silent.')
          })
          .catch((error: unknown) => musicDidNotStart(error))
          .finally(() => releaseStartup())
        return
      }
      void finishMusic(engine, element, parsed.data)
      return
    }
    clock.start()
    setNotice('Silent visuals are running on the session clock.')
    releaseStartup()
  }

  async function enableMusic() {
    if (!sessionPlaysMusic(applied.audio.audioMode) || !clock.running) {
      return
    }
    const existing = audio.current
    const engine = existing && existing.state !== 'closed' ? existing : new PrimeSpatialAudioEngine()
    audio.current = engine
    if (engine.state === 'closed') {
      engine.start(applied)
    }
    const element = mountedPrimeAudio(musicElement.current, 'session')
    element.crossOrigin = 'anonymous'
    musicElement.current = element
    try {
      await engine.resumeContext()
      if (!element.src && !music.current) {
        await attachAllowlistedMusic(engine, element, applied)
      } else {
        await element.play()
        await engine.fadeMusic(applied.audio.musicGain)
      }
      clearMusicUnlock()
      setNotice(applied.cymatics.enabled ? 'Music is playing with the silent pattern. The session clock was not restarted.' : 'Music is playing. The cymatic pattern stays silent.')
    } catch (error) {
      musicDidNotStart(error)
    }
  }

  async function togglePlayback() {
    if (!clock.running) {
      startSession()
      return
    }
    if (clock.paused) {
      if (audio.current && sessionPlaysMusic(applied.audio.audioMode)) {
        const resumed = await audio.current.resumePlayback()
        if (!resumed) {
          setNotice(audio.current.lastResumeError ?? 'Audio resume failed. The session stays paused.')
          return
        }
        setNotice('Music resumed. The session clock continued.')
      } else {
        setNotice('The session clock continued.')
      }
      clock.resume()
      return
    }
    await audio.current?.suspend()
    clock.pause()
    setNotice('The session clock is paused.')
  }

  async function saveDraft() {
    const parsed = primePrescriptionSchema.safeParse(draft)
    if (!parsed.success) {
      setNotice('The draft is not a valid session. Nothing was saved.')
      return
    }
    try {
      const token = await getToken()
      const savedPrescription = withStoredFaceFrames(parsed.data)
      writeStoredFaceFrames({
        male: savedPrescription.homunculus.faces.male.frame,
        female: savedPrescription.homunculus.faces.female.frame,
      })
      await apiRequest('/v1/prime/sessions', {
        method: 'POST',
        body: JSON.stringify({ name: savedPrescription.sessionName, prescription: savedPrescription }),
      }, token)
      setDraft(savedPrescription)
      setApplied(savedPrescription)
      setNotice('Session saved, including the male and female face frames.')
      await refreshSaved()
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Save failed. The draft is unchanged.')
    }
  }

  async function loadSaved(id: string) {
    if (!id) {
      return
    }
    try {
      const token = await getToken()
      const result = await apiRequest<{ prescription: PrimePrescription; warnings: string[] }>(
        `/v1/prime/sessions/${id}`,
        { method: 'GET' },
        token,
      )
      const parsed = primePrescriptionSchema.safeParse(result.prescription)
      if (!parsed.success) {
        setNotice('That saved session could not be read. The current draft is unchanged.')
        return
      }
      setDraft((current) => withStoredFaceFrames({ ...parsed.data, homunculus: current.homunculus }))
      setNotice(
        result.warnings.length > 0
          ? `Loaded with missing sigils: ${result.warnings.join(', ')}. Choose replacements before applying.`
          : 'Loaded into the draft. Apply it when you are ready.',
      )
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Load failed. The current draft is unchanged.')
    }
  }

  function sameSigilOrder(before: PrimePrescription['playlists'], after: PrimePrescription['playlists']) {
    return (['physical', 'emotional', 'mental', 'causal'] as const).every((channel) => {
      const left = before[channel]
      const right = after[channel]
      return left.length === right.length && left.every((item, index) => item.sigilCode === right[index]?.sigilCode)
    })
  }

  function copyAmplification(base: PrimePrescription['playlists'], source: PrimePrescription['playlists']) {
    return {
      physical: base.physical.map((item, index) => ({ ...item, amplification: source.physical[index]?.amplification ?? item.amplification })),
      emotional: base.emotional.map((item, index) => ({ ...item, amplification: source.emotional[index]?.amplification ?? item.amplification })),
      mental: base.mental.map((item, index) => ({ ...item, amplification: source.mental[index]?.amplification ?? item.amplification })),
      causal: base.causal.map((item, index) => ({ ...item, amplification: source.causal[index]?.amplification ?? item.amplification })),
    }
  }

  function applyDraft() {
    const parsed = primePrescriptionSchema.safeParse(draft)
    if (!parsed.success) {
      setNotice('The draft is not valid, so the session was left unchanged.')
      return
    }
    setApplied(parsed.data)
    setHeldPlaylists(null)
    setRevision((value) => value + 1)
    setSessionReady(true)
    setNotice('Your RAYD8 Prime session is ready.')
  }

  function commitLive(next: PrimePrescription) {
    const parsed = primePrescriptionSchema.safeParse(next)
    if (!parsed.success) {
      setNotice('That change was not valid, so the running session was left untouched.')
      return
    }
    const playlistsChanged = JSON.stringify(parsed.data.playlists) !== JSON.stringify(applied.playlists)
    const amplificationOnly = playlistsChanged && sameSigilOrder(applied.playlists, parsed.data.playlists)
    if (parsed.data.homunculus.showFace !== applied.homunculus.showFace) {
      faceChoice.current = parsed.data.homunculus.showFace ? 'on' : 'off'
    }
    const immediate = playlistsChanged && !amplificationOnly ? { ...parsed.data, playlists: applied.playlists } : parsed.data
    setPreviousApplied(applied)
    setApplied(immediate)
    setDraft(parsed.data)
    appearanceMeta.current = {
      ...appearanceMeta.current,
      avatar: immediate.homunculus.avatar,
      showFace: immediate.homunculus.showFace,
      showBody: immediate.homunculus.showBody,
    }
    if (rememberRef.current) void persistCurrent()
    setRevision((value) => value + 1)
    audio.current?.setMusicGain(parsed.data.audio.musicGain)
    if (amplificationOnly) {
      setHeldPlaylists((current) => (
        current ? { ...current, playlists: copyAmplification(current.playlists, parsed.data.playlists) } : null
      ))
      setNotice(appliedChangeNotice({ running: clock.running, paused: clock.paused }))
      return
    }
    if (playlistsChanged) {
      const slot = Math.max(1, applied.rotationSeconds * 1000)
      setHeldPlaylists({ at: Math.ceil((clock.elapsed + 1) / slot) * slot, playlists: parsed.data.playlists })
      setNotice(
        clock.paused
          ? 'The playlist is held until the next rotation. Animation and audio stay paused until Resume.'
          : clock.running
            ? 'The playlist changes at the next rotation. Playback stays on this clock.'
            : 'The playlist is stored. Playback is still waiting.',
      )
      return
    }
    setNotice(appliedChangeNotice({ running: clock.running, paused: clock.paused }))
  }

  function undoLive() {
    if (!previousApplied) {
      return
    }
    setApplied(previousApplied)
    setDraft(previousApplied)
    setHeldPlaylists(null)
    audio.current?.setMusicGain(previousApplied.audio.musicGain)
    setPreviousApplied(null)
    setRevision((value) => value + 1)
    setNotice(undoPlaybackNotice({ running: clock.running, paused: clock.paused }))
  }

  function freshId() {
    itemId.current += 1
    return `m${itemId.current}`
  }

  function closeActive(topic: GuideTopic, value: string) {
    setItems((current) =>
      current.map((item) => (item.kind === 'question' && item.topic === topic ? { ...item, status: 'done', value } : item)),
    )
  }

  function openTopic(topic: GuideTopic) {
    setItems((current) => {
      if (current.some((item) => item.kind === 'question' && item.topic === topic && item.status === 'active')) return current
      return [...current, { id: freshId(), kind: 'question', topic, status: 'active' }]
    })
  }

  function presentProposal(
    prescription: PrimePrescription,
    explanation: string,
    proposalGaps: string[],
    mode: { executionMode: 'live_ai' | 'deterministic_fallback'; fallbackReason: string | null; modelName?: string | null } = {
      executionMode: 'deterministic_fallback',
      fallbackReason: 'local_composition',
      modelName: null,
    },
  ) {
    const parsed = primePrescriptionSchema.parse(prescription)
    setPendingProposal(parsed)
    setConfirmReplace(false)
    setItems((current) => [
      ...current.filter((item) => item.kind !== 'proposal'),
      { id: freshId(), kind: 'proposal', prescription: parsed, explanation, gaps: proposalGaps, ...mode },
    ])
  }

  async function publishedCatalog(): Promise<PilotSigil[]> {
    try {
      const domains = ['physical', 'emotional', 'mental', 'causal'] as const
      const lists = await Promise.all(domains.map((domain) => searchSigils('', domain)))
      const merged = lists.flat()
      if (merged.length > 0) {
        return merged.map((sigil) => ({
          publicCode: sigil.publicCode,
          name: sigil.name,
          domain: sigil.domain as PilotSigil['domain'],
          category: sigil.category,
          description: sigil.description,
          assumptionStatement: sigil.description,
          primaryKeywords: sigil.keywords ?? [],
          secondaryKeywords: [],
          semanticTags: [sigil.domain],
          synonyms: [],
          relatedCodes: [],
          status: 'published',
        }))
      }
    } catch {
      // The selectable route is unavailable, so Guide Me stays on the static published pilots.
    }
    return publishedPilotSigils()
  }

  async function offerFrom(source: ComposerAnswers) {
    const parts = [
      source.intention.trim(),
      source.physical && `Physical assumption: ${source.physical}`,
      source.emotional && `Emotional assumption: ${source.emotional}`,
      source.mental && `Mental assumption: ${source.mental}`,
      source.causal && `Causal assumption: ${source.causal}`,
      source.durationInfinite ? 'Duration infinite' : source.durationMinutes && `Duration ${source.durationMinutes} minutes`,
      source.audioMode && `Audio ${source.audioMode}`,
      source.intensity && `Intensity ${source.intensity}`,
      'Create my session from these answers.',
    ].filter(Boolean)
    await sendText(parts.join('. ') || 'Create my session from a balanced intention.', { guideCompletion: true })
  }

  function continueGuide(source: ComposerAnswers) {
    const topic = nextTopic(source)
    if (!guidingRef.current) return
    if (topic) openTopic(topic)
    else offerFrom(source)
  }

  function guide() {
    guidingRef.current = true
    const topic = nextTopic(answersRef.current)
    if (!topic) {
      offerFrom(answersRef.current)
      return
    }
    openTopic(topic)
  }

  async function surprise() {
    const seed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const result = randomPrescription(seed, await publishedCatalog())
    presentProposal(
      withStoredFaceFrames(result.prescription),
      `A randomized session from seed ${result.seed}. It is a proposal, and playback has not started.`,
      result.gaps,
    )
  }

  function answerTopic(topic: GuideTopic, value: string) {
    const next = { ...answersRef.current }
    if (topic === 'intention') next.intention = value
    if (topic === 'approach' && (value === 'surface' || value === 'deep' || value === 'balanced' || value === 'prime-decide')) next.approach = value
    if (topic === 'physical' || topic === 'emotional' || topic === 'mental' || topic === 'causal') next[topic] = value
    if (topic === 'intensity') next.intensity = Number(value)
    if (topic === 'audio' && (value === 'cymatics' || value === 'music' || value === 'both')) next.audioMode = value
    if (topic === 'duration' && value === 'infinite') next.durationInfinite = true
    else if (topic === 'duration') {
      next.durationInfinite = false
      next.durationMinutes = Number(value)
    }
    setAnswers(next)
    closeActive(topic, value)
    continueGuide(next)
  }

  function skipTopic(topic: GuideTopic) {
    const next = {
      ...answersRef.current,
      skipped: answersRef.current.skipped.includes(topic) ? answersRef.current.skipped : [...answersRef.current.skipped, topic],
    }
    setAnswers(next)
    closeActive(topic, 'Skipped')
    continueGuide(next)
  }

  function decideTopic(topic: GuideTopic) {
    const approach = answersRef.current.approach === 'deep' || answersRef.current.approach === 'surface' ? answersRef.current.approach : 'balanced'
    const next = { ...answersRef.current }
    let label = 'Balanced'
    if (topic === 'approach') {
      next.approach = 'balanced'
      label = 'Balanced Session'
    }
    if (topic === 'intensity') {
      next.intensity = approach === 'surface' ? 6 : approach === 'deep' ? 3 : 4
      label = String(next.intensity)
    }
    if (topic === 'duration') {
      next.durationMinutes = approach === 'deep' ? 45 : approach === 'surface' ? 15 : 30
      label = `${next.durationMinutes} min`
    }
    if (topic === 'audio') {
      next.audioMode = 'both'
      label = 'Music and visuals'
    }
    if (topic === 'physical') {
      next.physical = approach === 'deep' ? 'comfort' : 'vitality'
      label = next.physical
    }
    if (topic === 'emotional') {
      next.emotional = 'peace'
      label = next.emotional
    }
    if (topic === 'mental') {
      next.mental = 'clarity'
      label = next.mental
    }
    if (topic === 'causal') {
      next.causal = approach === 'deep' ? 'stability' : 'prosperity'
      label = next.causal
    }
    if (topic === 'intention' && !next.intention) {
      next.intention = 'A balanced intention-based session.'
      label = next.intention
    }
    setAnswers(next)
    closeActive(topic, label)
    continueGuide(next)
  }

  function normalizeHeard(heard: ReturnType<typeof answersFromMessage>): Partial<ComposerAnswers> {
    return {
      intention: heard.intention,
      approach: heard.approach,
      physical: heard.physical?.join(' '),
      emotional: heard.emotional?.join(' '),
      mental: heard.mental?.join(' '),
      causal: heard.causal?.join(' '),
      intensity: heard.intensity,
      audioMode: heard.audioMode,
      durationMinutes: heard.durationMinutes,
    }
  }

  function mergeHeard(current: ComposerAnswers, heard: Partial<ComposerAnswers> | undefined) {
    if (!heard) return current
    const next = { ...current }
    const open = (topic: GuideTopic) => !current.skipped.includes(topic)
    if (open('intention') && !current.intention && heard.intention) next.intention = heard.intention
    if (open('approach') && !current.approach && heard.approach) next.approach = heard.approach
    if (open('physical') && !current.physical && heard.physical) next.physical = heard.physical
    if (open('emotional') && !current.emotional && heard.emotional) next.emotional = heard.emotional
    if (open('mental') && !current.mental && heard.mental) next.mental = heard.mental
    if (open('causal') && !current.causal && heard.causal) next.causal = heard.causal
    if (open('intensity') && current.intensity == null && heard.intensity != null) next.intensity = heard.intensity
    if (open('audio') && !current.audioMode && heard.audioMode) next.audioMode = heard.audioMode
    if (open('duration') && current.durationMinutes == null && heard.durationMinutes != null) next.durationMinutes = heard.durationMinutes
    return next
  }

  function overlayAnswers(base: PrimePrescription, source: ComposerAnswers) {
    let next = structuredClone(base)
    if (source.approach === 'surface' || source.approach === 'deep' || source.approach === 'balanced') {
      next = applyApproach(next, source.approach)
    } else if (source.approach === 'prime-decide') {
      next.approach = 'prime-decide'
    }
    if (source.intention.trim()) next.intention = source.intention.trim().slice(0, 280)
    if (source.durationInfinite) next.durationInfinite = true
    else if (source.durationMinutes) {
      next.durationMinutes = source.durationMinutes
      next.durationInfinite = false
    }
    if (source.audioMode) next.audio = { ...next.audio, audioMode: source.audioMode }
    if (source.intensity) {
      const amplification = Math.min(8, Math.max(1, Math.round(source.intensity))) as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
      for (const domain of ['physical', 'emotional', 'mental', 'causal'] as const) {
        next.playlists[domain] = next.playlists[domain].map((item) => ({ ...item, amplification }))
      }
      if (amplification <= 3) next.audio = { ...next.audio, cymaticGain: Math.min(next.audio.cymaticGain, 0.08) }
    }
    return primePrescriptionSchema.parse(next)
  }

  async function sendText(text: string, options?: { guideCompletion?: boolean }) {
    if (!options?.guideCompletion) {
      guidingRef.current = false
      setItems((current) =>
        current.map((item) =>
          item.kind === 'question' && item.status === 'active' ? { ...item, status: 'done', value: item.value ?? 'Continued in chat' } : item,
        ),
      )
    }
    const history: Array<{ role: 'user' | 'assistant'; content: string }> = []
    for (const item of items) {
      if (item.kind === 'user') history.push({ role: 'user', content: item.text.slice(0, 500) })
      else if (item.kind === 'note') history.push({ role: 'assistant', content: item.text.slice(0, 500) })
      else if (item.kind === 'proposal') history.push({ role: 'assistant', content: item.explanation.slice(0, 500) })
    }
    const messages = [...history, { role: 'user' as const, content: text.slice(0, 500) }].slice(-12)
    if (carriesFacialImage({ messages, prescription: draft })) {
      setItems((current) => [...current, { id: freshId(), kind: 'note', text: 'The assistant request was stopped because it included a facial image.' }])
      return
    }
    setItems((current) => [...current, { id: freshId(), kind: 'user', text }])
    setChatBusy(true)
    try {
      const token = await getToken()
      const turn = await apiRequest<{
        proposal: PrimePrescription | null
        explanation: string
        followUp: string | null
        gaps: string[]
        notice?: string | null
        failureClass?: string | null
        modelName?: string | null
        executionMode?: 'live_ai' | 'deterministic_fallback'
        fallbackReason?: string | null
        answers?: Partial<ComposerAnswers>
      }>(
        '/v1/prime/agent/turn',
        {
          method: 'POST',
          body: JSON.stringify({ messages, prescription: draft }),
        },
        token,
        { timeoutMs: 55_000 },
      )
      const merged = mergeHeard(answersRef.current, turn.answers ?? normalizeHeard(answersFromMessage(text)))
      const spoken = text.trim().slice(0, 280)
      const overlaySource = spoken.length >= 12 ? { ...merged, intention: spoken } : merged
      setAnswers(overlaySource)
      const gaps = [...(turn.gaps ?? [])]
      if (turn.notice) gaps.unshift(turn.notice)
      if (turn.proposal && !turn.failureClass) {
        const parsed = primePrescriptionSchema.safeParse(turn.proposal)
        if (parsed.success) {
          presentProposal(overlayAnswers(withStoredFaceFrames(parsed.data), overlaySource), turn.explanation, gaps, {
            executionMode: turn.executionMode === 'live_ai' ? 'live_ai' : 'deterministic_fallback',
            fallbackReason: turn.fallbackReason ?? null,
            modelName: turn.modelName ?? null,
          })
          return
        }
      }
      setItems((current) => [
        ...current,
        { id: freshId(), kind: 'note', text: turn.notice || turn.followUp || turn.explanation || 'The model did not compose a session.' },
      ])
    } catch (error) {
      const merged = mergeHeard(answersRef.current, normalizeHeard(answersFromMessage(text)))
      setAnswers(merged)
      setItems((current) => [
        ...current,
        { id: freshId(), kind: 'note', text: error instanceof Error ? error.message : 'The agent could not answer. You can still create the session or use Manual Configuration.' },
      ])
    } finally {
      setChatBusy(false)
    }
  }

  function applyShown() {
    if (!pendingProposal) {
      applyDraft()
      return
    }
    if (dirty) {
      setConfirmReplace(true)
      return
    }
    const framed = { ...withStoredFaceFrames(pendingProposal), homunculus: draft.homunculus }
    setDraft(framed)
    setApplied(framed)
    setSessionReady(true)
    setRevision((value) => value + 1)
    setNotice('Your RAYD8 Prime session is ready.')
  }

  function replaceWithProposal() {
    if (!pendingProposal) return
    const framed = { ...withStoredFaceFrames(pendingProposal), homunculus: draft.homunculus }
    setDraft(framed)
    setApplied(framed)
    setConfirmReplace(false)
    setSessionReady(true)
    setRevision((value) => value + 1)
    setNotice('Your RAYD8 Prime session is ready.')
  }

  function enterSession() {
    startSession()
  }

  function requestReturn() {
    if (!clock.running) {
      setAgentOpen(false)
      setView('composer')
      setNotice('Returned to session setup. Playback is not running.')
      return
    }
    setReturnOpen(true)
  }

  function endAndReturn() {
    stopPlayback()
    setReturnOpen(false)
    setAgentOpen(false)
    setView('composer')
    setNotice('Session ended. You are back at session setup. Playback has stopped.')
  }

  const figure = placingFace ? draft : applied

  async function persistCurrent() {
    if (!userId || !rememberRef.current) return
    const meta = appearanceMeta.current
    try {
      await writeAppearance({
        version: 1,
        userId,
        crop: blobs.current.crop,
        source: blobs.current.source,
        zoom: meta.transform.zoom,
        offsetX: meta.transform.offsetX,
        offsetY: meta.transform.offsetY,
        viewportWidth: meta.viewportWidth,
        viewportHeight: meta.viewportHeight,
        aspect: FACE_OVAL.width / FACE_OVAL.height,
        avatar: meta.avatar,
        showFace: Boolean(blobs.current.crop) && meta.showFace,
        showBody: meta.showBody,
        remember: true,
      })
      setSavedMessage('Appearance saved on this device.')
      setAppearanceError('')
    } catch (error) {
      setSavedMessage('')
      setAppearanceError(appearanceFailureMessage(error instanceof AppearanceStoreError ? error.problem : 'failed'))
    }
  }

  function setAppearance(patch: { showFace?: boolean; showBody?: boolean }) {
    if (typeof patch.showFace === 'boolean') {
      faceChoice.current = patch.showFace ? 'on' : 'off'
      appearanceMeta.current.showFace = patch.showFace
    }
    if (typeof patch.showBody === 'boolean') appearanceMeta.current.showBody = patch.showBody
    const apply = (recipe: PrimePrescription) => ({ ...recipe, homunculus: { ...recipe.homunculus, ...patch } })
    setDraft(apply)
    setApplied(apply)
    if (rememberRef.current) void persistCurrent()
  }

  async function applyPhoto(crop: ConfirmedCrop) {
    const retained = crop.sourceUrl
    for (const url of ownedUrls.current) {
      if (url !== retained) URL.revokeObjectURL(url)
    }
    ownedUrls.current = [crop.cropUrl]
    if (retained !== crop.cropUrl) ownedUrls.current.push(retained)
    const sourceBlob = blobs.current.source && sourceUrl === retained ? blobs.current.source : await fetch(retained).then((response) => response.blob())
    blobs.current = { crop: crop.cropBlob, source: sourceBlob }
    appearanceMeta.current = {
      ...appearanceMeta.current,
      transform: crop.transform,
      viewportWidth: crop.viewportWidth,
      viewportHeight: crop.viewportHeight,
      showFace: faceChoice.current === 'off' ? false : true,
    }
    if (faceChoice.current !== 'off') {
      faceChoice.current = 'on'
      const apply = (recipe: PrimePrescription) => ({ ...recipe, homunculus: { ...recipe.homunculus, showFace: true } })
      setDraft(apply)
      setApplied(apply)
    }
    setFaceUrl(crop.cropUrl)
    setSourceUrl(retained)
    setPose(crop.transform)
    if (rememberRef.current) await persistCurrent()
  }

  function setAvatar(avatar: 'male' | 'female') {
    appearanceMeta.current.avatar = avatar
    const apply = (recipe: PrimePrescription) => {
      const face = recipe.homunculus.faces[avatar]
      return {
        ...recipe,
        homunculus: { ...recipe.homunculus, avatar, scale: face.scale, offsetX: face.offsetX, offsetY: face.offsetY },
      }
    }
    setDraft(apply)
    setApplied(apply)
    if (rememberRef.current) void persistCurrent()
  }

  function removePhoto() {
    for (const url of ownedUrls.current) URL.revokeObjectURL(url)
    ownedUrls.current = []
    blobs.current = { crop: null, source: null }
    setFaceUrl(null)
    setSourceUrl(null)
    setPose(null)
    appearanceMeta.current.showFace = false
    const apply = (recipe: PrimePrescription) => ({ ...recipe, homunculus: { ...recipe.homunculus, showFace: false } })
    setDraft(apply)
    setApplied(apply)
    faceChoice.current = 'unset'
    if (rememberRef.current) void persistCurrent()
  }

  async function setRememberAppearance(on: boolean) {
    setRemember(on)
    rememberRef.current = on
    if (!userId) return
    if (!on) {
      setSavedMessage('')
      try {
        await deleteAppearance(userId)
        setAppearanceError('')
      } catch (error) {
        setAppearanceError(appearanceFailureMessage(error instanceof AppearanceStoreError ? error.problem : 'failed'))
      }
      return
    }
    await persistCurrent()
  }

  const manualPanel = (
      <PrimeControlPanel
        embedded
        dirty={dirty}
        draft={draft}
        notice={notice}
        onApply={applyDraft}
        onDiscard={() => {
          setDraft(applied)
          setNotice('Draft restored to the applied session.')
        }}
        onDraft={setDraft}
        faceUrl={faceUrl}
        sourceUrl={sourceUrl}
        pose={pose}
        remember={remember}
        savedMessage={savedMessage}
        errorMessage={appearanceError}
        onRemember={(on) => void setRememberAppearance(on)}
        onFaceApplied={(crop) => void applyPhoto(crop)}
        onFaceRemoved={removePhoto}
        onPreview={(musicId) => {
          void previewTrack(musicId).catch((error: unknown) => {
            setNotice(error instanceof Error ? error.message : 'That soundtrack could not be previewed.')
            stopPreview(true)
          })
        }}
        onStopPreview={() => stopPreview(true)}
        previewId={previewId}
        includeAppearance={false}
        onVisibility={setAppearance}
        onAvatar={setAvatar}
        onLoad={(id) => void loadSaved(id)}
        onSave={() => void saveDraft()}
        getToken={getToken}
        searchSigils={searchSigils}
        onToggle={() => setPanelOpen((open) => !open)}
        open={panelOpen}
        saved={saved}
      />
  )

  if (view === 'composer') {
    return (
      <>
      {adminPreview ? null : (
        <div className="flex justify-start bg-[#070b10] px-4 pt-3">
          <button
            className="rounded-full border border-white/15 bg-black/45 px-3 py-1.5 text-xs text-white/85 hover:bg-black/70"
            onClick={() => navigate('/dashboard#prime')}
            type="button"
          >
            Back to dashboard
          </button>
        </div>
      )}
      <PrimeComposer
        appearance={
          appearanceReady ? (
          <AppearanceCard
            draft={draft}
            errorMessage={appearanceError}
            faceUrl={faceUrl}
            onAvatar={setAvatar}
            onFaceApplied={(crop) => void applyPhoto(crop)}
            onFaceRemoved={removePhoto}
            onRemember={(on) => void setRememberAppearance(on)}
            onVisibility={setAppearance}
            pose={pose}
            remember={remember}
            savedMessage={savedMessage}
            sourceUrl={sourceUrl}
          />
          ) : (
          <section aria-busy="true" className="rounded-3xl border border-white/15 bg-black/35 p-4" data-testid="prime-appearance">
            <h2 className="text-sm font-semibold">Your Appearance</h2>
            <p className="mt-1 text-xs text-white/75">Restoring your appearance…</p>
          </section>
          )
        }
        chat={
          <PrimeConversation
            busy={chatBusy}
            canEnter={sessionReady && !dirty && appearanceReady}
            confirmReplace={confirmReplace}
            interactive
            items={items}
            onAnswer={answerTopic}
            onApply={applyShown}
            onCreate={() => offerFrom(answersRef.current)}
            onDecide={decideTopic}
            onEnter={enterSession}
            onGuide={guide}
            onKeep={() => setConfirmReplace(false)}
            onReplace={replaceWithProposal}
            onSend={(text) => void sendText(text)}
            onSkip={skipTopic}
            onSurprise={surprise}
            unapplied={sessionReady && dirty}
          />
        }
        manual={manualPanel}
        manualOpen={manualOpen}
        onManual={setManualOpen}
        reducedMotion={reducedMotion}
      />
      {notice ? <p className="sr-only" role="status">{notice}</p> : null}
      </>
    )
  }

  return (
    <PrimeLandscapeLock>
    <div className="relative flex h-full min-h-0 w-full bg-[#070b10] text-white">
      <div className="flex h-full min-h-0 min-w-0 flex-1 items-center justify-center" style={{ containerType: 'size' }}>
        <main
          className="relative overflow-hidden"
          data-aspect="16/9"
          data-testid="prime-stage"
          style={{ aspectRatio: '16 / 9', containerType: 'size', width: 'min(100cqw, calc(100cqh * 16 / 9))' }}
        >
        <AuroraLayer enabled={applied.aurora.enabled} reducedMotion={reducedMotion} />
        <HexGlyphCanvas
          active={clock.running && !clock.paused}
          prescription={applied}
          readElapsed={clock.readElapsed}
          reducedMotion={reducedMotion}
        />
        {PRIME_CELLULAR_FLOW_ENABLED ? (
        <FibonacciCanvas
          active={clock.running && !clock.paused}
          prescription={applied}
          readElapsed={clock.readElapsed}
          reducedMotion={reducedMotion}
        />
        ) : null}
        <CymaticsCanvas
          active={clock.running && !clock.paused}
          prescription={applied}
          readElapsed={clock.readElapsed}
          reducedMotion={reducedMotion}
        />
        <HomunculusStage
          aura={figure.homunculus.aura}
          avatar={figure.homunculus.avatar}
          elapsedMs={clock.elapsed}
          faceUrl={faceUrl}
          reducedMotion={reducedMotion}
          frame={figure.homunculus.faces[figure.homunculus.avatar].frame}
          offsetX={figure.homunculus.offsetX}
          offsetY={figure.homunculus.offsetY}
          showBody={figure.homunculus.showBody}
          showFace={figure.homunculus.showFace}
          onFrame={(frame) => {
            setDraft((current) => {
              const avatar = current.homunculus.avatar
              const nextFace = { ...current.homunculus.faces[avatar], frame }
              return {
                ...current,
                homunculus: {
                  ...current.homunculus,
                  faces: { ...current.homunculus.faces, [avatar]: nextFace },
                },
              }
            })
          }}
          placing={placingFace}
          scale={figure.homunculus.scale}
        />
        <AssumptionFrames
          elapsedMs={clock.elapsed}
          faceFrame={figure.homunculus.faces[figure.homunculus.avatar].frame}
          getToken={getToken}
          prescription={applied}
          reducedMotion={reducedMotion}
        />
        <PerimeterGlyphs prescription={applied} />
      </main>
      </div>
      <PrimeRuntimeChrome
        elapsedLabel={formatClock(clock.elapsed)}
        elapsedMs={clock.elapsed}
        onExit={() => {
          stopPlayback()
          navigate('/dashboard#prime')
        }}
        onPatch={commitLive}
        onPause={() => void togglePlayback()}
        onResume={() => void togglePlayback()}
        onReturn={requestReturn}
        onStart={() => void togglePlayback()}
        onToggleAgent={() => setAgentOpen((open) => !open)}
        paused={clock.paused}
        prescription={applied}
        running={clock.running}
        faceUrl={faceUrl}
        sourceUrl={sourceUrl}
        pose={pose}
        remember={remember}
        savedMessage={savedMessage}
        errorMessage={appearanceError}
        onRemember={(on) => void setRememberAppearance(on)}
        onFaceApplied={(crop) => void applyPhoto(crop)}
        onFaceRemoved={removePhoto}
        onPreview={(musicId) => {
          void previewTrack(musicId).catch((error: unknown) => {
            setNotice(error instanceof Error ? error.message : 'That soundtrack could not be previewed.')
            stopPreview(true)
          })
        }}
        onStopPreview={() => stopPreview(true)}
        previewId={previewId}
        uploadRequest={uploadRequest}
      />
      {agentOpen ? (
      <PrimeAgentPanel
        canUndo={previousApplied !== null}
        dirty={dirty}
        layout="overlay"
        mode="adjust"
        onApplyChanges={(prescription, proposedRevision) => {
          if (proposedRevision !== revisionRef.current) {
            setNotice('This change is out of date, so the running session was left untouched.')
            return
          }
          commitLive(prescription)
        }}
        onOpenChange={setAgentOpen}
        onUndo={undoLive}
        history={
          <PrimeConversation
            busy={false}
            canEnter={false}
            compact
            confirmReplace={false}
            interactive={false}
            items={items}
            onAnswer={() => undefined}
            onApply={() => undefined}
            onCreate={() => undefined}
            onDecide={() => undefined}
            onEnter={() => undefined}
            onGuide={() => undefined}
            onKeep={() => undefined}
            onReplace={() => undefined}
            onSend={() => undefined}
            onSkip={() => undefined}
            onSurprise={() => undefined}
          />
        }
        onUse={() => undefined}
        open={agentOpen}
        playback={clock.running ? (clock.paused ? 'paused' : 'running') : 'waiting'}
        requestAdjust={async (text, signal) => {
          const expected = revisionRef.current
          const token = await getToken()
          const result = await apiRequest<{ proposal: PrimePrescription | null; reason: string | null; deferred: string[] }>(
            '/v1/prime/agent/adjust',
            {
              method: 'POST',
              body: JSON.stringify({ text, revision: expected, expectedRevision: expected, prescription: applied }),
            },
            token,
            { signal, timeoutMs: 20_000 },
          )
          if (result.deferred?.includes('open-face-upload')) {
            setManualOpen(true)
            setUploadRequest((value) => value + 1)
          }
          if (revisionRef.current !== expected) {
            return { proposal: null, reason: 'This change is out of date.', deferred: result.deferred, revision: expected }
          }
          return { ...result, revision: expected }
        }}
        requestTurn={async () => {
          throw new Error('Live changes use the adjust path.')
        }}
      />
      ) : null}
      {returnOpen ? (
        <div className="absolute inset-0 z-[80] grid place-items-center bg-black/50 p-4" data-testid="prime-return-dialog" role="dialog">
          <div className="w-full max-w-sm rounded-3xl bg-[#070b10] p-5 text-sm">
            <p>This session is still playing.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button className="rounded-full bg-white px-3 py-1 text-black" onClick={() => setReturnOpen(false)} type="button">
                Stay in Session
              </button>
              <button className="rounded-full bg-white/10 px-3 py-1" data-testid="prime-end-return" onClick={endAndReturn} type="button">
                End Session and Return
              </button>
            </div>
          </div>
        </div>
      ) : null}
      {notice ? <p className="sr-only" role="status">{notice}</p> : null}
    </div>
    </PrimeLandscapeLock>
  )
}
