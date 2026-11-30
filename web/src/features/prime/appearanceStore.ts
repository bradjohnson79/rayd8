import { FACE_OVAL } from '../../../../api/src/modules/prime/core/prescription.ts'

export const APPEARANCE_SCHEMA_VERSION = 1
export const APPEARANCE_DB_NAME = 'rayd8-prime-appearance'
const APPEARANCE_STORE = 'appearances'

export type AppearanceAvatar = 'male' | 'female'

export type AppearanceRecord = {
  version: 1
  userId: string
  crop: Blob | null
  source: Blob | null
  zoom: number
  offsetX: number
  offsetY: number
  viewportWidth: number
  viewportHeight: number
  aspect: number
  avatar: AppearanceAvatar
  showFace: boolean
  showBody: boolean
  remember: true
}

export type AppearanceProblem =
  | 'unavailable'
  | 'quota'
  | 'restricted'
  | 'corrupt'
  | 'unsupported'
  | 'missing-crop'
  | 'missing-source'
  | 'failed'

export class AppearanceStoreError extends Error {
  readonly problem: AppearanceProblem

  constructor(problem: AppearanceProblem) {
    super(problem)
    this.name = 'AppearanceStoreError'
    this.problem = problem
  }
}

const ASPECT = FACE_OVAL.width / FACE_OVAL.height

export function appearanceFailureMessage(problem: AppearanceProblem) {
  if (problem === 'quota') return 'This device does not have room to save the photo. The photo stays in this session.'
  if (problem === 'unavailable' || problem === 'restricted') return 'This browser cannot save a photo on this device. The photo stays in this session.'
  if (problem === 'corrupt' || problem === 'unsupported') return 'The saved appearance on this device could not be read. You can upload a photo for this session.'
  if (problem === 'missing-source') return 'The saved photo can be used, but the original is missing. Upload it again to adjust the crop.'
  if (problem === 'missing-crop') return 'The saved face crop is missing. Upload a photo for this session.'
  return 'This device could not save your appearance. The photo stays in this session.'
}

export function carriesFacialImage(value: unknown) {
  const text = JSON.stringify(value)
  return text.includes('data:image') || text.includes('blob:')
}

function finite(value: unknown, fallback = 0) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

export function inspectAppearance(userId: string, value: unknown): { record: AppearanceRecord | null; problem: AppearanceProblem | null } {
  if (!value || typeof value !== 'object') return { record: null, problem: 'corrupt' }
  const raw = value as Partial<AppearanceRecord>
  if (raw.version !== APPEARANCE_SCHEMA_VERSION) return { record: null, problem: 'unsupported' }
  if (raw.userId !== userId || raw.remember !== true) return { record: null, problem: 'corrupt' }
  if (raw.avatar !== 'male' && raw.avatar !== 'female') return { record: null, problem: 'corrupt' }
  const crop = raw.crop instanceof Blob ? raw.crop : null
  const source = raw.source instanceof Blob ? raw.source : null
  if (raw.crop != null && !crop) return { record: null, problem: 'corrupt' }
  if (raw.source != null && !source) return { record: null, problem: 'corrupt' }
  const record: AppearanceRecord = {
    version: 1,
    userId,
    crop,
    source,
    zoom: finite(raw.zoom, 1),
    offsetX: finite(raw.offsetX),
    offsetY: finite(raw.offsetY),
    viewportWidth: finite(raw.viewportWidth),
    viewportHeight: finite(raw.viewportHeight),
    aspect: finite(raw.aspect, ASPECT),
    avatar: raw.avatar,
    showFace: raw.showFace === true && crop != null,
    showBody: raw.showBody !== false,
    remember: true,
  }
  if (Math.abs(record.aspect - ASPECT) > 0.02) return { record: null, problem: 'unsupported' }
  if (crop && !source) return { record, problem: 'missing-source' }
  if (!crop && source) return { record: { ...record, source: null, showFace: false }, problem: 'missing-crop' }
  return { record, problem: null }
}

function problemFrom(error: unknown): AppearanceProblem {
  if (error instanceof AppearanceStoreError) return error.problem
  if (typeof DOMException !== 'undefined' && error instanceof DOMException) {
    if (error.name === 'QuotaExceededError') return 'quota'
    if (error.name === 'SecurityError' || error.name === 'InvalidStateError') return 'restricted'
  }
  const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : ''
  if (name === 'QuotaExceededError') return 'quota'
  if (name === 'SecurityError') return 'restricted'
  return 'failed'
}

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.reject(new AppearanceStoreError('unavailable'))
  return new Promise<IDBDatabase>((resolve, reject) => {
    let request: IDBOpenDBRequest
    try {
      request = indexedDB.open(APPEARANCE_DB_NAME, APPEARANCE_SCHEMA_VERSION)
    } catch {
      reject(new AppearanceStoreError('restricted'))
      return
    }
    request.onupgradeneeded = () => {
      const database = request.result
      if (!database.objectStoreNames.contains(APPEARANCE_STORE)) database.createObjectStore(APPEARANCE_STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new AppearanceStoreError('unavailable'))
    request.onblocked = () => reject(new AppearanceStoreError('restricted'))
  })
}

function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) {
  return openDatabase().then(
    (database) =>
      new Promise<T>((resolve, reject) => {
        const transaction = database.transaction(APPEARANCE_STORE, mode)
        const request = action(transaction.objectStore(APPEARANCE_STORE))
        request.onsuccess = () => {
          database.close()
          resolve(request.result)
        }
        request.onerror = () => {
          database.close()
          reject(request.error ?? new AppearanceStoreError('failed'))
        }
        transaction.onerror = () => {
          database.close()
          reject(transaction.error ?? new AppearanceStoreError('failed'))
        }
      }),
  )
}

export async function readAppearance(userId: string) {
  if (!userId) return { record: null, problem: null as AppearanceProblem | null }
  try {
    const stored = await run<unknown>('readonly', (store) => store.get(userId))
    if (stored == null) return { record: null, problem: null as AppearanceProblem | null }
    const inspected = inspectAppearance(userId, stored)
    if (!inspected.record) await deleteAppearance(userId).catch(() => undefined)
    return inspected
  } catch (error) {
    throw new AppearanceStoreError(problemFrom(error))
  }
}

export async function writeAppearance(record: AppearanceRecord) {
  const inspected = inspectAppearance(record.userId, record)
  if (!inspected.record || inspected.problem === 'corrupt' || inspected.problem === 'unsupported') {
    throw new AppearanceStoreError(inspected.problem ?? 'corrupt')
  }
  try {
    await run('readwrite', (store) => store.put(inspected.record, record.userId))
  } catch (error) {
    throw new AppearanceStoreError(problemFrom(error))
  }
}

export async function deleteAppearance(userId: string) {
  if (!userId) return
  try {
    await run('readwrite', (store) => store.delete(userId))
  } catch (error) {
    throw new AppearanceStoreError(problemFrom(error))
  }
}
