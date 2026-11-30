import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'
import { z } from 'zod'

const currentDir = dirname(fileURLToPath(import.meta.url))

dotenv.config({
  path: resolve(currentDir, '../../.env'),
})

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3001),
  APP_URL: z.string().default('http://localhost:5173'),
  /** Optional extra CORS origin for staging/preview (comma-separated allowed). */
  EXTRA_CORS_ORIGIN: z.string().optional(),
  DATABASE_URL: z.string().optional(),
  CLERK_SECRET_KEY: z.string().optional(),
  CLERK_PUBLISHABLE_KEY: z.string().optional(),
  CLERK_JWT_KEY: z.string().optional(),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PREMIUM_PRICE_ID: z.string().optional(),
  STRIPE_REGEN_PRICE_ID: z.string().optional(),
  STRIPE_AMRITA_PRICE_ID: z.string().optional(),
  MUX_TOKEN_ID: z.string().optional(),
  MUX_TOKEN_SECRET: z.string().optional(),
  MUX_SIGNING_KEY_ID: z.string().optional(),
  MUX_SIGNING_KEY_PRIVATE: z.string().optional(),
  MUX_ENV_KEY: z.string().optional(),
  /** Non-production / QA soak only. Minutes until Mux playback JWT expiry (default 720). */
  MUX_PLAYBACK_TOKEN_TTL_MINUTES: z.coerce.number().int().positive().max(720).optional(),
  /** Must be "true" to allow short TTL in production-like NODE_ENV=production for staged soak. */
  RAYD8_ALLOW_SHORT_MUX_TTL: z.string().optional(),
  UMAMI_API_KEY: z.string().optional(),
  UMAMI_BASE_URL: z.string().optional(),
  UMAMI_WEBSITE_ID: z.string().optional(),
  OPEN_AI_API_KEY: z.string().optional(),
  OPENROUTER_API_KEY: z.string().optional(),
  OPEN_ROUTER_API_KEY: z.string().optional(),
  PRIME_AI_PROVIDER: z.enum(['openrouter', 'openai']).optional(),
  PRIME_AI_MODEL: z.string().optional(),
  PUPPETEER_EXECUTABLE_PATH: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  CONTACT_FROM_EMAIL: z.string().email().optional(),
  SOURCE_OF_TRUTH_ADMIN_EMAILS: z.string().optional(),
  AWEBER_CLIENT_ID: z.string().optional(),
  AWEBER_CLIENT_SECRET: z.string().optional(),
  AWEBER_REFRESH_TOKEN: z.string().optional(),
  AWEBER_ACCOUNT_ID: z.string().optional(),
  AWEBER_LIST_ID: z.string().optional(),
  AWEBER_SYNC_ENABLED: z.string().optional(),
  /** Off unless exactly "true". Ignored in production unless PRIME_ALLOW_PRODUCTION is also true. */
  PRIME_ENABLED: z.string().optional(),
  PRIME_ALLOW_PRODUCTION: z.string().optional(),
  PRIME_FOUNDRY_GENERATION_MODEL: z.string().optional(),
  PRIME_FOUNDRY_EMBEDDING_MODEL: z.string().optional(),
  PRIME_FOUNDRY_ALLOW_LIVE: z.string().optional(),
  PRIME_FOUNDRY_GENERATE_ALL: z.string().optional(),
})

export const env = envSchema.parse(process.env)
