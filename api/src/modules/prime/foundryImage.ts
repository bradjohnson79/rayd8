import { imageClient } from './core/agentModel.js'
import { imageGenerationRequest, type FoundryImageQuality } from './core/imagePlan.js'
import { decodePng } from './core/raster.js'

export function classifyImageError(error: unknown) {
  const message = error instanceof Error ? error.message : 'Image generation failed.'
  const status = error && typeof error === 'object' && 'status' in error ? Number((error as { status?: number }).status) : 0
  if (status === 401 || /api key/i.test(message)) return 'OpenAI rejected the API key. No image was created.'
  if (status === 403 || /does not have access|model_not_found|must be verified/i.test(message)) {
    return 'OpenAI refused this model for the active project. No image was created. The model was not changed.'
  }
  if (status === 400 || /invalid parameter|unsupported parameter|unknown parameter/i.test(message)) {
    return 'OpenAI rejected an image parameter. No image was created. The model was not changed.'
  }
  return message.replace(/sk-[A-Za-z0-9_-]+/g, '[key]').slice(0, 180)
}

export async function requestSigilPng(prompt: string, quality: FoundryImageQuality) {
  const client = imageClient(120_000)
  if (!client) {
    return { ok: false as const, error: 'OpenAI is not configured for image generation.', called: false }
  }
  try {
    const response = await client.images.generate(imageGenerationRequest(prompt, quality))
    const b64 = response.data?.[0]?.b64_json
    if (!b64) {
      return { ok: false as const, error: 'The image model returned no image.', called: true }
    }
    const png = Buffer.from(b64, 'base64')
    const decoded = decodePng(png)
    if (!decoded) {
      return { ok: false as const, error: 'The image model returned a PNG that could not be read.', called: true, png }
    }
    return { ok: true as const, png, ...decoded, called: true }
  } catch (error) {
    return { ok: false as const, error: classifyImageError(error), called: true }
  }
}
