import { env } from '../env.js'

export const CORRELATION_ID_HEADER = 'x-rayd8-correlation-id'

function parseExtraCorsOrigins(value: string | undefined): string[] {
  if (!value?.trim()) return []
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0 && /^https?:\/\//i.test(entry))
}

const allowedCorsOrigins = Array.from(
  new Set([
    env.APP_URL.trim(),
    'https://rayd8.app',
    'https://www.rayd8.app',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    ...parseExtraCorsOrigins(env.EXTRA_CORS_ORIGIN),
  ]),
)

/**
 * Single source of truth for CORS. Shared between the production server and
 * the reliability test harness so the authenticated status matrix exercises
 * the exact production CORS contract.
 */
export const ARTWORK_CACHE_HEADERS = [
  'x-rayd8-artwork-kind',
  'x-rayd8-artwork-version',
  'x-rayd8-artwork-cache',
] as const

export function buildCorsOptions(): {
  allowedHeaders: string[]
  credentials: boolean
  exposedHeaders: string[]
  methods: string[]
  origin: string[]
} {
  return {
    allowedHeaders: ['Content-Type', 'Authorization', CORRELATION_ID_HEADER],
    credentials: true,
    exposedHeaders: [...ARTWORK_CACHE_HEADERS],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    origin: allowedCorsOrigins,
  }
}

export { allowedCorsOrigins }
