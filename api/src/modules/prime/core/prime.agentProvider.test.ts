import { describe, expect, it } from 'vitest'
import { PILOT_SIGILS } from './catalog.js'
import { createDefaultPrescription } from './prescription.js'
import { DEEPSEEK_FLASH_MODEL, GPT5_MINI_MODEL, proposeFromTools } from './propose.js'
import { interpretAdjustment, validateLivePatch } from './sessionCompose.js'
import {
  completeAgentDraft,
  extractJsonObject,
  failureClassFor,
  resetPrimeModelCheck,
} from './agentModel.js'

const published = PILOT_SIGILS.filter((sigil) => sigil.status === 'published').map((sigil) => ({
  publicCode: sigil.publicCode,
  name: sigil.name,
  domain: sigil.domain,
}))

function listed(ids: string[]) {
  return async () => ({
    ok: true,
    status: 200,
    json: async () => ({ data: ids.map((id) => ({ id })) }),
  })
}

describe('Prime agent provider', () => {
  it('requires the exact DeepSeek model before a completion', async () => {
    resetPrimeModelCheck()
    let completed = false
    const result = await completeAgentDraft(
      { intention: 'A calm session', published, musicIds: [], requestId: 'model-missing' },
      {
        provider: 'openrouter',
        model: DEEPSEEK_FLASH_MODEL,
        key: 'test-key',
        fetchImpl: listed(['deepseek/other']) as unknown as typeof fetch,
        complete: async () => {
          completed = true
          return { model: DEEPSEEK_FLASH_MODEL, choices: [{ message: { content: '{}' } }] }
        },
      },
    )
    expect(completed).toBe(false)
    expect(result.draft).toBeNull()
    expect(result.diagnostics.failureClass).toBe('model_unavailable')
    expect(result.diagnostics.model).toBe(DEEPSEEK_FLASH_MODEL)
  })

  it('uses GPT-5 Mini only when the OpenAI provider is selected', async () => {
    resetPrimeModelCheck()
    let requested = ''
    const result = await completeAgentDraft(
      { intention: 'A calm session', published, musicIds: [], requestId: 'openai-rollback' },
      {
        provider: 'openai',
        model: GPT5_MINI_MODEL,
        key: 'test-key',
        complete: async (request) => {
          requested = request.model
          return {
            model: GPT5_MINI_MODEL,
            choices: [{ message: { content: '{"title":"Calm","durationMinutes":20}' } }],
          }
        },
      },
    )
    expect(requested).toBe(GPT5_MINI_MODEL)
    expect(result.diagnostics.provider).toBe('openai')
    expect(result.diagnostics.executionMode).toBe('live_ai')
    expect(result.draft?.title).toBe('Calm')
  })

  it('reports a missing key without composing a session', async () => {
    const result = await completeAgentDraft(
      { intention: 'A calm session', published, musicIds: [], requestId: 'missing-key' },
      { provider: 'openrouter', model: DEEPSEEK_FLASH_MODEL, key: '' },
    )
    expect(result.draft).toBeNull()
    expect(result.diagnostics.failureClass).toBe('missing_credentials')
    expect(failureClassFor('timeout')).toBe('timeout')
  })

  it('classifies a timeout and extracts one fenced JSON object', async () => {
    resetPrimeModelCheck()
    const timedOut = await completeAgentDraft(
      { intention: 'A calm session', published, musicIds: [], requestId: 'timeout' },
      {
        provider: 'openrouter',
        model: DEEPSEEK_FLASH_MODEL,
        key: 'test-key',
        fetchImpl: listed([DEEPSEEK_FLASH_MODEL]) as unknown as typeof fetch,
        complete: async () => {
          throw new Error('Request timed out.')
        },
      },
    )
    expect(timedOut.diagnostics.failureClass).toBe('timeout')
    expect(timedOut.draft).toBeNull()
    const parsed = JSON.parse(extractJsonObject('Here is the session:\n```json\n{"title":"Quiet"}\n```\nThanks'))
    expect(parsed.title).toBe('Quiet')
  })

  it('drops an unpublished code instead of presenting it as a session', () => {
    const rejected = proposeFromTools({
      intention: 'Use only the private code',
      catalog: PILOT_SIGILS,
      musicIds: [],
      modelUsed: true,
      reportedModel: DEEPSEEK_FLASH_MODEL,
      draft: {
        playlists: {
          physical: [{ sigilCode: 'P-SECRET-999', amplification: 4 }],
          emotional: [],
          mental: [],
          causal: [],
        },
      },
    })
    expect(rejected.proposal).toBeNull()
    expect(rejected.gaps.join(' ')).toMatch(/P-SECRET-999/)
    expect(rejected.applied).toBe(false)
  })

  it('keeps the applied prescription ahead of a conflicting adjustment', () => {
    const current = createDefaultPrescription()
    current.durationMinutes = 45
    current.fibonacciFlow.sequence = 'standard'
    const cooler = interpretAdjustment('Make the colors cooler and the cellular flow more subtle.', current)
    const validated = validateLivePatch({
      base: current,
      revision: 2,
      expectedRevision: 2,
      patch: cooler.patch,
      catalog: PILOT_SIGILS,
    })
    expect(cooler.undo).toBe(false)
    expect(validated.ok).toBe(true)
    if (!validated.ok) return
    expect(validated.next.hexGrid.spectralPalette).toEqual(['blue', 'aqua', 'violet'])
    expect(validated.next.fibonacciFlow.flowIntensity).toBe('balanced')
    expect(validated.next.fibonacciFlow.enabled).toBe(true)
    expect(validated.next.durationMinutes).toBe(45)
    expect(validated.next.fibonacciFlow.sequence).toBe('standard')
    const scanner = interpretAdjustment('Turn the cymatics into a live medical diagnostic scanner.', current)
    expect(scanner.patch).toEqual({})
    expect(scanner.reason).toMatch(/not a supported Prime control/)
  })
})
