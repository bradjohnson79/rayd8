import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import type { PrimePrescription } from '../../../../api/src/modules/prime/core/prescription.ts'
import { PrimeSpatialAudioEngine } from './audioEngine.ts'

type FakeParam = {
  value: number
  cancelScheduledValues: () => void
  setValueAtTime: (value: number) => void
  linearRampToValueAtTime: (value: number) => void
}

class FakeContext {
  static sources = 0
  state: AudioContextState = 'running'
  currentTime = 0
  destination = {}
  createGain() {
    const param: FakeParam = {
      value: 1,
      cancelScheduledValues() {},
      setValueAtTime(value: number) {
        param.value = value
      },
      linearRampToValueAtTime(value: number) {
        param.value = value
      },
    }
    return {
      gain: param,
      connect() {},
      disconnect() {},
    }
  }
  createMediaElementSource() {
    FakeContext.sources += 1
    return { connect() {}, disconnect() {} }
  }
  createAnalyser() {
    return {
      fftSize: 2048,
      connect() {},
      disconnect() {},
      getFloatTimeDomainData(buffer: Float32Array) {
        buffer.fill(0)
      },
    }
  }
  resume() {
    this.state = 'running'
    return Promise.resolve()
  }
  suspend() {
    this.state = 'suspended'
    return Promise.resolve()
  }
  close() {
    this.state = 'closed'
    return Promise.resolve()
  }
}

function media(src = 'song') {
  return {
    volume: 1,
    muted: false,
    loop: false,
    paused: true,
    currentTime: 0,
    src,
    crossOrigin: '',
    pause() {
      this.paused = true
    },
    play() {
      this.paused = false
      return Promise.resolve()
    },
  }
}

function recipe(gain: number, musicId = 'track-a', audioMode: PrimePrescription['audio']['audioMode'] = 'both') {
  return { audio: { audioMode, musicGain: gain, musicId, musicLoop: false } } as PrimePrescription
}

globalThis.AudioContext = FakeContext as unknown as typeof AudioContext

afterEach(() => {
  FakeContext.sources = 0
})

test('a suspended audio context plays through the element instead of capturing it', () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  const Original = globalThis.AudioContext
  class SuspendedContext extends FakeContext {
    state: AudioContextState = 'suspended'
    resume() {
      return Promise.resolve()
    }
  }
  globalThis.AudioContext = SuspendedContext as unknown as typeof AudioContext
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  assert.equal(FakeContext.sources, 0)
  assert.equal(element.volume, 0.7)
  assert.equal(engine.musicRoute, 'none')
  globalThis.AudioContext = Original
})

test('a prefetched element volume is not multiplied again by the gain node', () => {
  const element = media()
  element.volume = 0.7
  const engine = new PrimeSpatialAudioEngine()
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  assert.equal(element.volume, 0.7)
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  const signal = engine.describeSignal()
  assert.equal(signal.elementVolume, 1)
  assert.equal(signal.gainNode, 0.7)
  assert.equal(signal.masterGain, 1)
  assert.equal(signal.effectiveGain, 0.7)
  assert.equal(signal.activeSources, 1)
  assert.equal(FakeContext.sources, 1)
})

test('steady state matches the slider at 70% and at 100%', async () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  element.play()
  const at70 = engine.describeSignal()
  assert.equal(at70.effectiveGain, 0.7)
  assert.equal(at70.elementVolume, 1)
  engine.setMusicGain(1)
  await new Promise((resolve) => setTimeout(resolve, 100))
  const at100 = engine.describeSignal()
  assert.equal(at100.effectiveGain, 1)
  assert.equal(at100.elementVolume, 1)
  assert.equal(at100.gainNode, 1)
  assert.equal(at100.fade, null)
})

test('mute and unmute use the selected gain once', async () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  engine.setMusicGain(0)
  assert.equal(engine.describeSignal().effectiveGain, 0)
  engine.setMusicGain(0.7)
  await new Promise((resolve) => setTimeout(resolve, 100))
  const signal = engine.describeSignal()
  assert.equal(signal.effectiveGain, 0.7)
  assert.equal(signal.elementVolume, 1)
  assert.equal(signal.fade, null)
})

test('pause and resume keep the selected gain', async () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  element.play()
  await engine.suspend()
  assert.equal(element.paused, true)
  assert.equal(engine.describeSignal().gainNode, 0.7)
  const resumed = await engine.resumePlayback()
  assert.equal(resumed, true)
  const signal = engine.describeSignal()
  assert.equal(signal.playbackState, 'playing')
  assert.equal(signal.effectiveGain, 0.7)
  assert.equal(signal.elementVolume, 1)
})

test('track changes keep one source and the selected gain', () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7, 'track-a'))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7, 'track-a'))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7, 'track-b'))
  const signal = engine.describeSignal()
  assert.equal(signal.trackId, 'track-b')
  assert.equal(signal.effectiveGain, 0.7)
  assert.equal(signal.activeSources, 1)
  assert.equal(FakeContext.sources, 1)
  assert.equal(engine.contextsOpened, 1)
})

test('a fade finishes at the selected gain and a newer fade wins', async () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.2))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.2))
  const first = engine.fadeMusic(0.2, 0.05)
  await engine.fadeMusic(0.8, 0)
  await first
  await new Promise((resolve) => setTimeout(resolve, 80))
  const signal = engine.describeSignal()
  assert.equal(signal.effectiveGain, 0.8)
  assert.equal(signal.elementVolume, 1)
  assert.equal(signal.fade, null)
})

test('disabling and restoring music returns to the selected gain', async () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  await engine.fadeMusic(0, 0)
  assert.equal(engine.describeSignal().effectiveGain, 0)
  await engine.fadeMusic(0.7, 0)
  const signal = engine.describeSignal()
  assert.equal(signal.effectiveGain, 0.7)
  assert.equal(signal.elementVolume, 1)
  assert.equal(signal.masterGain, 1)
})

test('consecutive volume changes do not compound', async () => {
  const element = media()
  const clock = { starts: 0 }
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  element.src = 'still-loaded'
  engine.setMusicGain(0.1)
  engine.setMusicGain(0.25)
  engine.setMusicGain(0.5)
  engine.setMusicGain(1)
  await new Promise((resolve) => setTimeout(resolve, 120))
  const signal = engine.describeSignal()
  assert.equal(signal.effectiveGain, 1)
  assert.equal(signal.elementVolume, 1)
  assert.equal(signal.gainNode, 1)
  assert.equal(engine.contextsOpened, 1)
  assert.equal(element.src, 'still-loaded')
  assert.equal(clock.starts, 0)
})

test('ending the session releases the only music source', () => {
  const element = media()
  const engine = new PrimeSpatialAudioEngine()
  engine.start(recipe(0.7))
  engine.attachMusic(element as unknown as HTMLAudioElement, recipe(0.7))
  engine.stop()
  const signal = engine.describeSignal()
  assert.equal(signal.activeSources, 0)
  assert.equal(signal.effectiveGain, 0)
  assert.equal(signal.playbackState, 'absent')
  assert.equal(engine.state, 'closed')
  assert.equal(element.src, '')
  assert.equal(engine.contextsOpened, 1)
})
