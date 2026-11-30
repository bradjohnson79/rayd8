import assert from 'node:assert/strict'
import test from 'node:test'
import { FACE_OVAL } from '../../../../api/src/modules/prime/core/prescription.ts'
import {
  appearanceFailureMessage,
  carriesFacialImage,
  inspectAppearance,
  type AppearanceRecord,
} from './appearanceStore.ts'

const aspect = FACE_OVAL.width / FACE_OVAL.height

function record(userId: string, patch: Partial<AppearanceRecord> = {}): AppearanceRecord {
  return {
    version: 1,
    userId,
    crop: new Blob(['crop'], { type: 'image/webp' }),
    source: new Blob(['source'], { type: 'image/jpeg' }),
    zoom: 1.4,
    offsetX: 12,
    offsetY: -8,
    viewportWidth: 320,
    viewportHeight: 320,
    aspect,
    avatar: 'female',
    showFace: true,
    showBody: true,
    remember: true,
    ...patch,
  }
}

test('a saved appearance stays on its own account', () => {
  const saved = record('user-a')
  const own = inspectAppearance('user-a', saved)
  const other = inspectAppearance('user-b', saved)
  assert.equal(own.problem, null)
  assert.equal(own.record?.avatar, 'female')
  assert.equal(own.record?.zoom, 1.4)
  assert.equal(other.record, null)
  assert.equal(other.problem, 'corrupt')
})

test('unsupported and damaged records are rejected', () => {
  assert.equal(inspectAppearance('user-a', { ...record('user-a'), version: 2 }).problem, 'unsupported')
  assert.equal(inspectAppearance('user-a', { ...record('user-a'), crop: 'data:image/png;base64,abc' }).problem, 'corrupt')
  assert.equal(inspectAppearance('user-a', null).problem, 'corrupt')
  const missingSource = inspectAppearance('user-a', record('user-a', { source: null }))
  assert.equal(missingSource.problem, 'missing-source')
  assert.equal(missingSource.record?.crop instanceof Blob, true)
  const missingCrop = inspectAppearance('user-a', record('user-a', { crop: null }))
  assert.equal(missingCrop.problem, 'missing-crop')
  assert.equal(missingCrop.record?.showFace, false)
})

test('preferences can be saved without a photograph', () => {
  const saved = inspectAppearance('user-a', record('user-a', { crop: null, source: null, showFace: true, avatar: 'male', showBody: false }))
  assert.equal(saved.problem, null)
  assert.equal(saved.record?.showFace, false)
  assert.equal(saved.record?.showBody, false)
  assert.equal(saved.record?.avatar, 'male')
})

test('facial images are not part of an assistant request', () => {
  const prescription = { intention: 'Steady breath', playlists: { mental: ['M-CLARITY-001'] }, homunculus: { avatar: 'male', showFace: true } }
  assert.equal(carriesFacialImage({ messages: [{ role: 'user', content: 'Create my session' }], prescription }), false)
  assert.equal(carriesFacialImage({ prescription, face: 'data:image/webp;base64,abc' }), true)
  assert.equal(carriesFacialImage({ faceUrl: 'blob:http://127.0.0.1/face' }), true)
})

test('storage failures stay non-destructive', () => {
  assert.match(appearanceFailureMessage('quota'), /stays in this session/)
  assert.match(appearanceFailureMessage('unavailable'), /cannot save/)
  assert.match(appearanceFailureMessage('corrupt'), /could not be read/)
  assert.match(appearanceFailureMessage('missing-source'), /adjust the crop/)
})
