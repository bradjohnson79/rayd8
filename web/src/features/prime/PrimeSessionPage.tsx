import { RedirectToSignIn, useAuth } from '@clerk/react'
import Hls from 'hls.js'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { publishedPilotSigils } from '../../../../api/src/modules/prime/core/catalog.ts'
import { createDefaultPrescription, primePrescriptionSchema, type PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { answersFromMessage, applyApproach, prescriptionFromAnswers, randomPrescription } from '../../../../api/src/modules/prime/core/sessionCompose.ts'
import { apiRequest } from '../../services/api'
import { PrimeSpatialAudioEngine } from './audioEngine'
import { AuroraLayer, ChargingBorder, HomunculusStage, PerimeterGlyphs } from './layers/StageChrome'
import { AssumptionFrames } from './layers/AssumptionFrames'
import { CymaticsCanvas } from './layers/CymaticsCanvas'
import { FibonacciCanvas } from './layers/FibonacciCanvas'
import { HexGlyphCanvas } from './layers/HexGlyphCanvas'
import { PrimeLandscapeLock } from './PrimeLandscapeLock'
import { PrimeRuntimeChrome } from './PrimeRuntimeChrome'
import { PrimeAgentPanel } from './PrimeAgentPanel'
import { PrimeConversation, type TranscriptItem } from './PrimeConversation'
import { emptyAnswers, nextTopic, PrimeComposer, type ComposerAnswers, type GuideTopic } from './PrimeComposer'
import { PrimeControlPanel, type PublishedSigil, type SavedSessionSummary } from './PrimeControlPanel'
import { withStoredFaceFrames, writeStoredFaceFrames } from './faceFrames'
import { isPrimeClientEnabled } from './primeFlag'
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
  const { getToken, isLoaded, isSignedIn } = useAuth()
  const clock = useSessionClock(devElapsedMs())
  const audio = useRef<PrimeSpatialAudioEngine | null>(null)
  const music = useRef<Hls | null>(null)
  const initial = useMemo(() => withStoredFaceFrames(createDefaultPrescription()), [])
  const [applied, setApplied] = useState<PrimePrescription>(initial)
  const [draft, setDraft] = useState<PrimePrescription>(initial)
  const [faceUrl, setFaceUrl] = useState<string | null>(null)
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
  const [agentOpen, setAgentOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [revision, setRevision] = useState(0)
  const revisionRef = useRef(0)
  const [previousApplied, setPreviousApplied] = useState<PrimePrescription | null>(null)
  const [heldPlaylists, setHeldPlaylists] = useState<{ at: number; playlists: PrimePrescription['playlists'] } | null>(null)
  const [placingFace, setPlacingFace] = useState(false)
  const [notice, setNotice] = useState('Edit the draft, then apply it to the session.')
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
    const params = new URLSearchParams({ q: query, domain })
    const result = await apiRequest<{ sigils: PublishedSigil[] }>(`/v1/prime/sigils/selectable?${params}`, { method: 'GET' }, token)
    return result.sigils
  }, [getToken])

  useEffect(() => {
    return () => {
      music.current?.destroy()
      audio.current?.stop()
    }
  }, [])

  useEffect(() => {
    if (clock.running && clock.paused) {
      void audio.current?.suspend()
    }
  }, [clock.paused, clock.running])

  useEffect(() => {
    if (!clock.running || clock.paused || devElapsedMs() !== null) {
      return
    }
    if (clock.elapsed >= applied.durationMinutes * 60_000) {
      music.current?.destroy()
      music.current = null
      audio.current?.stop()
      clock.end()
      setNotice('The session reached its duration.')
    }
  }, [applied.durationMinutes, clock.elapsed, clock.end, clock.paused, clock.running])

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

  async function refreshSaved() {
    try {
      const token = await getToken()
      const result = await apiRequest<{ sessions: SavedSessionSummary[] }>('/v1/prime/sessions', { method: 'GET' }, token)
      setSaved(result.sessions)
    } catch {
      setSaved([])
    }
  }

  if (!isPrimeClientEnabled() && !adminPreview) {
    return <Navigate replace to="/" />
  }

  if (!isLoaded) {
    return <div className="min-h-screen bg-[#070b10]" />
  }

  if (!isSignedIn) {
    return <RedirectToSignIn redirectUrl="/prime" />
  }

  async function attachAllowlistedMusic(engine: PrimeSpatialAudioEngine) {
    const token = await getToken()
    const playback = await apiRequest<{ signed_url?: string }>('/v1/prime/music-token', { method: 'GET' }, token)
    if (!playback.signed_url) {
      throw new Error('Allowlisted music is unavailable.')
    }
    const element = new Audio()
    element.crossOrigin = 'anonymous'
    music.current?.destroy()
    if (Hls.isSupported()) {
      const stream = new Hls()
      music.current = stream
      stream.loadSource(playback.signed_url)
      stream.attachMedia(element)
    } else {
      element.src = playback.signed_url
    }
    engine.attachMusic(element, applied)
    await element.play()
  }

  async function togglePlayback() {
    if (!clock.running) {
      const engine = audio.current ?? new PrimeSpatialAudioEngine()
      engine.start(applied)
      audio.current = engine
      if (applied.audio.audioMode !== 'cymatics') {
        try {
          await attachAllowlistedMusic(engine)
        } catch (error) {
          setNotice(error instanceof Error ? error.message : 'Allowlisted music did not start.')
          clock.start()
          return
        }
      }
      setNotice(`Audio graph open. Spatial mode ${engine.spatialMode}.`)
      clock.start()
      return
    }
    if (clock.paused) {
      const resumed = await audio.current?.resumePlayback()
      if (!resumed) {
        setNotice(audio.current?.lastResumeError ?? 'Audio resume failed. The session stays paused.')
        return
      }
      clock.resume()
      setNotice(`Audio resumed. Spatial mode ${audio.current?.spatialMode ?? 'stereo'}.`)
      return
    }
    await audio.current?.suspend()
    clock.pause()
    setNotice('Audio suspended with the session clock.')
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
      setDraft(withStoredFaceFrames(parsed.data))
      setNotice(
        result.warnings.length > 0
          ? `Loaded with missing sigils: ${result.warnings.join(', ')}. Choose replacements before applying.`
          : 'Loaded into the draft. Apply it when you are ready.',
      )
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Load failed. The current draft is unchanged.')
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
    setNotice('Applied to the session.')
  }

  function commitLive(next: PrimePrescription) {
    const parsed = primePrescriptionSchema.safeParse(next)
    if (!parsed.success) {
      setNotice('That change was not valid, so the running session was left untouched.')
      return
    }
    const playlistsChanged = JSON.stringify(parsed.data.playlists) !== JSON.stringify(applied.playlists)
    const immediate = playlistsChanged ? { ...parsed.data, playlists: applied.playlists } : parsed.data
    setPreviousApplied(applied)
    setApplied(immediate)
    setDraft(parsed.data)
    setRevision((value) => value + 1)
    audio.current?.setGains(parsed.data.audio.cymaticGain, parsed.data.audio.musicGain)
    if (playlistsChanged) {
      const slot = Math.max(1, applied.rotationSeconds * 1000)
      setHeldPlaylists({ at: Math.ceil((clock.elapsed + 1) / slot) * slot, playlists: parsed.data.playlists })
      setNotice(clock.paused ? 'The playlist is held until the next rotation. Animation and audio stay paused until Resume.' : 'The playlist changes at the next rotation. Playback stays on this clock.')
      return
    }
    setNotice(clock.paused ? 'The change is stored. Animation and audio stay paused until Resume.' : 'Change applied. Playback stays on this clock.')
  }

  function undoLive() {
    if (!previousApplied) {
      return
    }
    setApplied(previousApplied)
    setDraft(previousApplied)
    setHeldPlaylists(null)
    audio.current?.setGains(previousApplied.audio.cymaticGain, previousApplied.audio.musicGain)
    setPreviousApplied(null)
    setRevision((value) => value + 1)
    setNotice('The last change was undone. The clock stayed running.')
  }

  function freshId() {
    itemId.current += 1
    return `m${itemId.current}`
  }

  function toApiAnswers(source: ComposerAnswers) {
    const words = (value: string) => (value.trim() ? value.trim().split(/[^a-z0-9]+/i).filter(Boolean) : undefined)
    return {
      intention: source.intention,
      approach: source.approach ?? undefined,
      physical: words(source.physical),
      emotional: words(source.emotional),
      mental: words(source.mental),
      causal: words(source.causal),
      intensity: source.intensity ?? undefined,
      audioMode: source.audioMode ?? undefined,
      durationMinutes: source.durationMinutes ?? undefined,
      skipped: source.skipped,
    }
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

  function presentProposal(prescription: PrimePrescription, explanation: string, proposalGaps: string[]) {
    const parsed = primePrescriptionSchema.parse(prescription)
    setPendingProposal(parsed)
    setConfirmReplace(false)
    setItems((current) => [
      ...current.filter((item) => item.kind !== 'proposal'),
      { id: freshId(), kind: 'proposal', prescription: parsed, explanation, gaps: proposalGaps },
    ])
  }

  function offerFrom(source: ComposerAnswers) {
    const built = prescriptionFromAnswers(toApiAnswers(source), publishedPilotSigils())
    presentProposal(built.prescription, 'This session uses your answers and Balanced defaults for anything still open.', built.gaps)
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

  function surprise() {
    const seed = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const result = randomPrescription(seed, publishedPilotSigils())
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
    if (topic === 'duration') next.durationMinutes = Number(value)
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
      next.audioMode = approach === 'deep' ? 'music' : 'cymatics'
      label = next.audioMode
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
    if (source.durationMinutes) next.durationMinutes = source.durationMinutes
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

  async function sendText(text: string) {
    setItems((current) => [...current, { id: freshId(), kind: 'user', text }])
    setChatBusy(true)
    try {
      const token = await getToken()
      const turn = await apiRequest<{
        proposal: PrimePrescription | null
        explanation: string
        followUp: string | null
        gaps: string[]
        answers?: Partial<ComposerAnswers>
      }>('/v1/prime/agent/turn', { method: 'POST', body: JSON.stringify({ messages: [{ role: 'user', content: text }] }) }, token, { timeoutMs: 20_000 })
      const merged = mergeHeard(answersRef.current, turn.answers ?? normalizeHeard(answersFromMessage(text)))
      setAnswers(merged)
      if (turn.proposal) {
        const parsed = primePrescriptionSchema.safeParse(turn.proposal)
        if (parsed.success) {
          presentProposal(overlayAnswers(withStoredFaceFrames(parsed.data), merged), turn.explanation, turn.gaps ?? [])
          return
        }
      }
      setItems((current) => [
        ...current,
        { id: freshId(), kind: 'note', text: turn.followUp || turn.explanation || 'Tell me a little more, or create the session from what we have.' },
      ])
      guidingRef.current = true
      continueGuide(merged)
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
    const framed = withStoredFaceFrames(pendingProposal)
    setDraft(framed)
    setApplied(framed)
    setSessionReady(true)
    setRevision((value) => value + 1)
    setNotice('Applied to the session. Enter when you are ready. Start stays on the session.')
  }

  function replaceWithProposal() {
    if (!pendingProposal) return
    const framed = withStoredFaceFrames(pendingProposal)
    setDraft(framed)
    setApplied(framed)
    setConfirmReplace(false)
    setSessionReady(true)
    setRevision((value) => value + 1)
    setNotice('Applied to the session. Enter when you are ready. Start stays on the session.')
  }

  function enterSession() {
    if (!sessionReady || dirty) {
      setNotice('Apply the session before entering. Start stays on the session controls.')
      return
    }
    setView('session')
  }

  function requestReturn() {
    if (!clock.running) {
      setAgentOpen(false)
      setView('composer')
      return
    }
    setReturnOpen(true)
  }

  function endAndReturn() {
    music.current?.destroy()
    music.current = null
    audio.current?.stop()
    clock.end()
    setReturnOpen(false)
    setAgentOpen(false)
    setView('composer')
  }

  const figure = placingFace ? draft : applied

  const manualPanel = (
      <PrimeControlPanel
        embedded
        dirty={dirty}
        draft={draft}
        notice={notice}
        onPlacingFace={(placing) => {
          setPlacingFace(placing)
          if (placing) {
            setNotice('Drag the square onto the illustrated face, then save. Switch figures and place the other one too.')
          }
        }}
        onSaveFaceFrame={() => {
          const faces = draft.homunculus.faces
          writeStoredFaceFrames({
            male: faces.male.frame,
            female: faces.female.frame,
          })
          setApplied((current) => ({
            ...current,
            homunculus: {
              ...current.homunculus,
              faces: {
                male: { ...current.homunculus.faces.male, frame: faces.male.frame },
                female: { ...current.homunculus.faces.female, frame: faces.female.frame },
              },
            },
          }))
          const male = faces.male.frame
          const female = faces.female.frame
          setNotice(
            `Face frames saved. Male left ${male.left}%, top ${male.top}%, size ${male.size}%. Female left ${female.left}%, top ${female.top}%, size ${female.size}%.`,
          )
        }}
        placingFace={placingFace}
        onApply={applyDraft}
        onDiscard={() => {
          setDraft(applied)
          setNotice('Draft restored to the applied session.')
        }}
        onDraft={setDraft}
        onFace={setFaceUrl}
        onLoad={(id) => void loadSaved(id)}
        onSave={() => void saveDraft()}
        searchSigils={searchSigils}
        onToggle={() => setPanelOpen((open) => !open)}
        open={panelOpen}
        saved={saved}
      />
  )

  if (view === 'composer') {
    return (
      <PrimeComposer
        chat={
          <PrimeConversation
            busy={chatBusy}
            canEnter={sessionReady && !dirty}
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
          />
        }
        manual={manualPanel}
        manualOpen={manualOpen}
        onEnter={enterSession}
        onManual={setManualOpen}
        ready={sessionReady && !dirty}
      />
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
        <HexGlyphCanvas elapsedMs={clock.elapsed} prescription={applied} reducedMotion={reducedMotion} />
        <FibonacciCanvas elapsedMs={clock.elapsed} prescription={applied} reducedMotion={reducedMotion} />
        <CymaticsCanvas prescription={applied} />
        <HomunculusStage
          aura={figure.homunculus.aura}
          avatar={figure.homunculus.avatar}
          elapsedMs={clock.elapsed}
          faceUrl={faceUrl}
          reducedMotion={reducedMotion}
          frame={figure.homunculus.faces[figure.homunculus.avatar].frame}
          offsetX={figure.homunculus.offsetX}
          offsetY={figure.homunculus.offsetY}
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
          prescription={applied}
          reducedMotion={reducedMotion}
        />
        <PerimeterGlyphs prescription={applied} />
        <ChargingBorder elapsedMs={clock.elapsed} prescription={applied} />
      </main>
      </div>
      <PrimeRuntimeChrome
        elapsedLabel={formatClock(clock.elapsed)}
        onExit={() => {
          music.current?.destroy()
          music.current = null
          audio.current?.stop()
          clock.end()
          navigate('/dashboard')
        }}
        onPatch={commitLive}
        onPause={() => void togglePlayback()}
        onPlaceFace={setPlacingFace}
        onResume={() => void togglePlayback()}
        onReturn={requestReturn}
        onStart={() => void togglePlayback()}
        onToggleAgent={() => setAgentOpen((open) => !open)}
        paused={clock.paused}
        placingFace={placingFace}
        prescription={applied}
        running={clock.running}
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
