import { RedirectToSignIn } from '@clerk/react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '@clerk/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createDefaultPrescription, type PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { PrimeSpatialAudioEngine } from './audioEngine'
import { FaceStudio } from './FaceStudio'
import { AssumptionFrames } from './layers/AssumptionFrames'
import { CymaticsCanvas } from './layers/CymaticsCanvas'
import { FibonacciCanvas } from './layers/FibonacciCanvas'
import { HexGlyphCanvas } from './layers/HexGlyphCanvas'
import { AuroraLayer, ChargingBorder, HomunculusStage, PerimeterGlyphs } from './layers/StageChrome'
import { PrimeAgentPanel } from './PrimeAgentPanel'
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
  const { isLoaded, isSignedIn } = useAuth()
  const clock = useSessionClock(devElapsedMs())
  const audio = useRef<PrimeSpatialAudioEngine | null>(null)
  const [prescription, setPrescription] = useState<PrimePrescription>(() => createDefaultPrescription())
  const [avatar, setAvatar] = useState<'male' | 'female'>('male')
  const [faceUrl, setFaceUrl] = useState<string | null>(null)
  const [panelOpen, setPanelOpen] = useState(true)
  const [audioNote, setAudioNote] = useState('Cymatic audio starts with the session.')
  const reducedMotion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    [],
  )

  useEffect(() => {
    return () => audio.current?.stop()
  }, [])

  useEffect(() => {
    if (clock.running && clock.paused) {
      void audio.current?.suspend()
    }
  }, [clock.paused, clock.running])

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
        lastResumeError: engine?.lastResumeError ?? null,
      }
    }
    publish()
    const timer = window.setInterval(publish, 200)
    return () => window.clearInterval(timer)
  }, [])

  if (!isPrimeClientEnabled()) {
    return <Navigate replace to="/" />
  }

  if (!isLoaded) {
    return <div className="min-h-screen bg-[#070b10]" />
  }

  if (!isSignedIn) {
    return <RedirectToSignIn redirectUrl="/prime" />
  }

  async function togglePlayback() {
    if (!clock.running) {
      const engine = audio.current ?? new PrimeSpatialAudioEngine()
      if (prescription.audio.audioMode !== 'music') {
        engine.start(prescription)
      } else {
        engine.start({ ...prescription, audio: { ...prescription.audio, audioMode: 'both', cymaticGain: 0 } })
      }
      audio.current = engine
      setAudioNote(`Audio graph open. Spatial mode ${engine.spatialMode}.`)
      clock.start()
      return
    }
    if (clock.paused) {
      const resumed = await audio.current?.resumePlayback()
      if (!resumed) {
        setAudioNote(audio.current?.lastResumeError ?? 'Audio resume failed. The session stays paused.')
        return
      }
      clock.resume()
      setAudioNote(`Audio resumed. Spatial mode ${audio.current?.spatialMode ?? 'stereo'}.`)
      return
    }
    await audio.current?.suspend()
    clock.pause()
    setAudioNote('Audio suspended with the session clock.')
  }

  return (
    <main className="relative min-h-screen overflow-hidden text-white">
      <AuroraLayer enabled={prescription.aurora.enabled} reducedMotion={reducedMotion} />
      <HexGlyphCanvas elapsedMs={clock.elapsed} prescription={prescription} reducedMotion={reducedMotion} />
      <FibonacciCanvas elapsedMs={clock.elapsed} prescription={prescription} reducedMotion={reducedMotion} />
      <CymaticsCanvas prescription={prescription} />
      <HomunculusStage avatar={avatar} faceUrl={faceUrl} />
      <AssumptionFrames elapsedMs={clock.elapsed} prescription={prescription} />
      <PerimeterGlyphs prescription={prescription} />
      <ChargingBorder elapsedMs={clock.elapsed} prescription={prescription} />
      <PrimeAgentPanel onApply={setPrescription} />
      <div className="absolute bottom-4 left-4 z-40 flex items-center gap-2">
        <button className="rounded-full bg-white px-4 py-2 text-sm text-black" onClick={togglePlayback} type="button">
          {!clock.running ? 'Start' : clock.paused ? 'Resume' : 'Pause'}
        </button>
        <button
          className="rounded-full bg-white/15 px-4 py-2 text-sm"
          onClick={() => {
            audio.current?.stop()
            clock.end()
            setAudioNote('Audio graph closed.')
          }}
          type="button"
        >
          End
        </button>
        <span className="text-sm tabular-nums">{formatClock(clock.elapsed)}</span>
        <button className="rounded-full bg-white/10 px-3 py-2 text-xs" onClick={() => setPanelOpen((open) => !open)} type="button">
          {panelOpen ? 'Hide setup' : 'Setup'}
        </button>
      </div>
      {panelOpen ? (
        <section className="absolute bottom-20 left-4 z-40 max-h-[50vh] w-[min(100%-2rem,360px)] overflow-auto rounded-3xl border border-white/15 bg-black/60 p-4 text-sm backdrop-blur">
          <p className="text-xs uppercase tracking-[0.18em] text-white/60">Session</p>
          <p className="mt-2 text-white/80">{audioNote}</p>
          <label className="mt-3 block text-xs">
            Rotation
            <select
              className="mt-1 w-full rounded-xl bg-white/10 p-2"
              onChange={(event) =>
                setPrescription((current) => ({
                  ...current,
                  rotationSeconds: Number(event.target.value) as PrimePrescription['rotationSeconds'],
                }))
              }
              value={prescription.rotationSeconds}
            >
              {[15, 30, 60, 90].map((seconds) => (
                <option key={seconds} value={seconds}>
                  {seconds} seconds
                </option>
              ))}
            </select>
          </label>
          <label className="mt-3 block text-xs">
            Amplification on the first physical sigil
            <input
              className="mt-1 w-full"
              max={8}
              min={1}
              onChange={(event) => {
                const level = Number(event.target.value)
                setPrescription((current) => ({
                  ...current,
                  playlists: {
                    ...current.playlists,
                    physical: current.playlists.physical.map((item, index) =>
                      index === 0
                        ? {
                            ...item,
                            amplification: level as PrimePrescription['playlists']['physical'][number]['amplification'],
                          }
                        : item,
                    ),
                  },
                }))
              }}
              type="range"
              value={prescription.playlists.physical[0]?.amplification ?? 4}
            />
          </label>
          <div className="mt-4">
            <FaceStudio avatar={avatar} onAvatar={setAvatar} onFace={setFaceUrl} />
          </div>
        </section>
      ) : null}
    </main>
  )
}
