import { clampUnit, MUSIC_GAIN_MAX, planMusicSignal } from '../../../../api/src/modules/prime/core/audio.ts'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'

export function sessionPlaysMusic(audioMode: PrimePrescription['audio']['audioMode']) {
  return audioMode !== 'cymatics'
}

export type MusicFadeReport = {
  to: number
  seconds: number
  active: boolean
}

export type MusicSignalReport = {
  trackId: string | null
  playbackState: 'playing' | 'paused' | 'absent'
  elementVolume: number | null
  elementMuted: boolean | null
  contextState: AudioContextState | 'closed'
  selectedGain: number
  gainNode: number | null
  masterGain: 1
  fade: MusicFadeReport | null
  effectiveGain: number
  activeSources: number
  rms: number | null
  peak: number | null
}

export class PrimeSpatialAudioEngine {
  private context: AudioContext | null = null
  private musicElement: HTMLAudioElement | null = null
  private musicSource: MediaElementAudioSourceNode | null = null
  private musicGain: GainNode | null = null
  private analyser: AnalyserNode | null = null
  private levelBuffer: Float32Array<ArrayBuffer> | null = null
  private selectedGain = 0
  private fadeGeneration = 0
  private fade: MusicFadeReport | null = null
  private trackId: string | null = null
  spatialMode: 'hrtf' | 'stereo' = 'stereo'
  private musicTime = 0
  private musicShouldContinue = false
  lastResumeError: string | null = null
  contextsOpened = 0
  musicElementsAttached = 0
  musicRoute: 'destination' | 'none' = 'none'

  get musicPaused() {
    return this.musicElement ? this.musicElement.paused : null
  }

  get state(): AudioContextState | 'closed' {
    return this.context?.state ?? 'closed'
  }

  start(prescription: PrimePrescription) {
    if (!sessionPlaysMusic(prescription.audio.audioMode)) {
      return
    }
    this.notePrescription(prescription)
    if (this.context && this.context.state !== 'closed') {
      if (this.context.state === 'suspended') void this.resumeContext()
      return
    }
    const keptElement = this.context ? null : this.musicElement
    if (this.context) this.stop()
    const context = new AudioContext()
    this.contextsOpened += 1
    this.context = context
    this.spatialMode = 'stereo'
    if (keptElement) this.musicElement = keptElement
    if (context.state === 'suspended') {
      void context.resume()
    }
  }

  async resumeContext() {
    if (!this.context || this.context.state === 'closed') return this.state
    if (this.context.state === 'suspended') {
      try {
        await this.context.resume()
      } catch {
        return this.state
      }
    }
    return this.state
  }

  attachMusic(element: HTMLAudioElement, prescription: PrimePrescription) {
    this.notePrescription(prescription)
    element.loop = prescription.audio.musicLoop
    const direct = () => {
      if (this.musicSource) this.releaseMusicGraph()
      element.volume = planMusicSignal(prescription.audio.musicGain).gainNode
      const alreadyOwned = this.musicElement === element
      this.musicElement = element
      if (!alreadyOwned) this.musicElementsAttached += 1
      this.musicShouldContinue = false
      this.fade = null
      this.musicRoute = 'none'
      return 'element' as const
    }
    if (!this.context || this.context.state !== 'running') {
      return direct()
    }
    if (this.musicElement === element && this.musicSource) {
      this.applySelectedGain(0)
      return 'graph' as const
    }
    if (this.musicElement && this.musicElement !== element) {
      this.releaseMusicGraph()
      this.musicElement.pause()
    }
    const planned = planMusicSignal(prescription.audio.musicGain)
    const gain = this.context.createGain()
    gain.gain.value = planned.gainNode
    this.musicGain = gain
    this.selectedGain = planned.gainNode
    try {
      element.volume = planned.elementVolume
      element.crossOrigin = 'anonymous'
      element.loop = prescription.audio.musicLoop
      this.musicSource = this.context.createMediaElementSource(element)
      this.musicSource.connect(gain)
      const analyser = this.context.createAnalyser()
      analyser.fftSize = 2048
      gain.connect(analyser)
      analyser.connect(this.context.destination)
      this.analyser = analyser
      this.levelBuffer = new Float32Array(analyser.fftSize)
      this.musicRoute = 'destination'
      const alreadyOwned = this.musicElement === element
      this.musicElement = element
      if (!alreadyOwned) this.musicElementsAttached += 1
      this.musicShouldContinue = false
      this.fade = null
      return 'graph' as const
    } catch {
      gain.disconnect()
      this.musicGain = null
      this.analyser = null
      element.volume = planned.gainNode
      element.loop = prescription.audio.musicLoop
      const alreadyOwned = this.musicElement === element
      this.musicElement = element
      if (!alreadyOwned) this.musicElementsAttached += 1
      this.musicShouldContinue = false
      this.fade = null
      return 'element' as const
    }
  }

  async fadeMusic(music: number, seconds = 0.12) {
    const generation = this.applySelectedGain(seconds, music)
    if (seconds > 0) {
      await new Promise((resolve) => setTimeout(resolve, Math.round(seconds * 1000)))
    }
    this.lockGain(generation, music)
  }

  pauseMusic() {
    if (!this.musicElement || this.musicElement.paused) return
    this.musicTime = this.musicElement.currentTime
    this.musicShouldContinue = true
    this.musicElement.pause()
  }

  setMusicGain(music: number) {
    const seconds = this.context?.state === 'running' ? 0.08 : 0
    const generation = this.applySelectedGain(seconds, music)
    if (seconds > 0) {
      void this.finishFade(generation, music, seconds)
    }
  }

  async suspend() {
    if (this.musicElement && !this.musicElement.paused) {
      this.musicTime = this.musicElement.currentTime
      this.musicShouldContinue = true
      this.musicElement.pause()
    }
    if (this.context && this.context.state === 'running') {
      await this.context.suspend()
    }
  }

  async resumePlayback() {
    this.lastResumeError = null
    if (!this.context) {
      this.lastResumeError = 'Audio context is closed.'
      return false
    }
    try {
      if (this.context.state === 'suspended') {
        await this.context.resume()
      }
    } catch (error) {
      this.lastResumeError = error instanceof Error ? error.message : 'Audio resume failed.'
      return false
    }
    if (this.musicElement && (this.musicShouldContinue || this.musicElement.paused)) {
      this.musicElement.currentTime = this.musicTime
      try {
        await this.musicElement.play()
      } catch (error) {
        this.lastResumeError = error instanceof Error ? error.message : 'Music resume failed.'
        return false
      }
    }
    this.applySelectedGain(0, this.selectedGain)
    return this.context.state === 'running'
  }

  describeGraph() {
    return {
      oscillatorCount: 0,
      hasAnalyser: this.analyser !== null,
      analyserFeedsDestination: this.analyser !== null && this.musicRoute === 'destination',
      musicRoute: this.musicRoute,
      contextState: this.state,
      contextsOpened: this.contextsOpened,
    }
  }

  describeSignal(): MusicSignalReport {
    const elementVolume = this.musicElement ? this.musicElement.volume : null
    const gainNode = this.musicGain ? this.musicGain.gain.value : null
    const elementMuted = this.musicElement ? this.musicElement.muted : null
    const routed = gainNode === null ? (elementVolume ?? 0) : (elementVolume ?? 1) * gainNode
    const effectiveGain = elementMuted ? 0 : routed
    const level = this.sampleLevel()
    return {
      trackId: this.trackId,
      playbackState: this.musicElement ? (this.musicElement.paused ? 'paused' : 'playing') : 'absent',
      elementVolume,
      elementMuted,
      contextState: this.state,
      selectedGain: this.selectedGain,
      gainNode,
      masterGain: 1,
      fade: this.fade ? { ...this.fade } : null,
      effectiveGain,
      activeSources: this.musicSource && this.musicElement ? 1 : this.musicElement ? 1 : 0,
      rms: level?.rms ?? null,
      peak: level?.peak ?? null,
    }
  }

  stop() {
    this.releaseMusicGraph()
    if (this.musicElement) {
      this.musicElement.pause()
      this.musicElement.src = ''
    }
    this.musicElement = null
    this.musicRoute = 'none'
    this.fade = null
    this.selectedGain = 0
    this.trackId = null
    if (this.context) {
      void this.context.close()
      this.context = null
    }
  }

  private notePrescription(prescription: PrimePrescription) {
    this.trackId = prescription.audio.musicId
    this.selectedGain = clampUnit(prescription.audio.musicGain, MUSIC_GAIN_MAX)
  }

  private applySelectedGain(seconds: number, music = this.selectedGain) {
    const planned = planMusicSignal(music)
    this.selectedGain = planned.gainNode
    const generation = ++this.fadeGeneration
    if (this.musicGain && this.context) {
      if (this.musicElement) this.musicElement.volume = planned.elementVolume
      const now = this.context.currentTime
      const param = this.musicGain.gain
      param.cancelScheduledValues(now)
      param.setValueAtTime(param.value, now)
      if (seconds > 0) {
        param.linearRampToValueAtTime(planned.gainNode, now + seconds)
        this.fade = { to: planned.gainNode, seconds, active: true }
      } else {
        param.setValueAtTime(planned.gainNode, now)
        this.fade = null
      }
      return generation
    }
    if (this.musicElement) this.musicElement.volume = planned.gainNode
    this.fade = null
    return generation
  }

  private async finishFade(generation: number, music: number, seconds: number) {
    await new Promise((resolve) => setTimeout(resolve, Math.round(seconds * 1000)))
    this.lockGain(generation, music)
  }

  private lockGain(generation: number, music: number) {
    if (generation !== this.fadeGeneration) return
    const planned = planMusicSignal(music)
    this.selectedGain = planned.gainNode
    if (!this.musicGain || !this.context) {
      if (this.musicElement && !this.musicGain) this.musicElement.volume = planned.gainNode
      this.fade = null
      return
    }
    const now = this.context.currentTime
    this.musicGain.gain.cancelScheduledValues(now)
    this.musicGain.gain.setValueAtTime(planned.gainNode, now)
    if (this.musicElement) this.musicElement.volume = planned.elementVolume
    this.fade = null
  }

  private releaseMusicGraph() {
    this.musicSource?.disconnect()
    this.musicSource = null
    this.musicGain?.disconnect()
    this.musicGain = null
    this.analyser?.disconnect()
    this.analyser = null
    this.levelBuffer = null
  }

  private sampleLevel() {
    if (!this.analyser || !this.levelBuffer) return null
    this.analyser.getFloatTimeDomainData(this.levelBuffer)
    let sum = 0
    let peak = 0
    for (const sample of this.levelBuffer) {
      sum += sample * sample
      const absolute = Math.abs(sample)
      if (absolute > peak) peak = absolute
    }
    return {
      rms: Math.sqrt(sum / this.levelBuffer.length),
      peak,
    }
  }
}
