import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { primeDemoIsAvailable, resolvePrimePromoCta } from './primePromoCta.ts'

describe('homepage Prime promo call to action', () => {
  it('sends a signed-out visitor to the Amrita subscription page', () => {
    const cta = resolvePrimePromoCta({
      isAuthenticated: false,
      isLoading: false,
      plan: null,
    })

    assert.equal(cta.kind, 'upgrade')
    assert.equal(cta.label, 'Experience RAYD8 Prime')
    assert.equal(cta.href, '/subscription?plan=amrita')
    assert.equal(cta.disabled, false)
  })

  it('sends free, premium, and REGEN members to the Amrita upgrade page', () => {
    for (const plan of ['free', 'premium', 'regen'] as const) {
      const cta = resolvePrimePromoCta({
        isAuthenticated: true,
        isLoading: false,
        plan,
      })

      assert.equal(cta.kind, 'upgrade')
      assert.equal(cta.href, '/subscription?plan=amrita')
      assert.equal(cta.label, 'Experience RAYD8 Prime')
    }
  })

  it('launches Prime for an Amrita member', () => {
    const cta = resolvePrimePromoCta({
      isAuthenticated: true,
      isLoading: false,
      plan: 'amrita',
    })

    assert.equal(cta.kind, 'launch')
    assert.equal(cta.label, 'Launch RAYD8 Prime')
    assert.equal(cta.href, '/prime')
  })

  it('keeps the button unavailable while membership is loading', () => {
    const cta = resolvePrimePromoCta({
      isAuthenticated: true,
      isLoading: true,
      plan: null,
    })

    assert.equal(cta.kind, 'loading')
    assert.equal(cta.disabled, true)
    assert.equal(cta.href, null)
    assert.equal(cta.label, 'Checking your membership')
  })

  it('hides the demo until a published video URL is supplied', () => {
    assert.equal(primeDemoIsAvailable(), false)
    assert.equal(primeDemoIsAvailable('   '), false)
    assert.equal(primeDemoIsAvailable('https://rayd8.app/prime-demo'), true)
  })
})
