import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { hasPrimePlanAccess, resolvePrimeAccessDecision } from './primeAccess.ts'

describe('Prime plan access', () => {
  it('includes Prime only with Amrita', () => {
    assert.equal(hasPrimePlanAccess('amrita'), true)
    assert.equal(hasPrimePlanAccess('regen'), false)
    assert.equal(hasPrimePlanAccess('premium'), false)
    assert.equal(hasPrimePlanAccess('free'), false)
    assert.equal(hasPrimePlanAccess(null), false)
  })

  it('waits for the account plan before opening Prime', () => {
    assert.equal(
      resolvePrimeAccessDecision({
        authStatus: 'signed-in',
        dbBackedPlan: null,
        dbPlanChecked: false,
      }),
      'loading',
    )
  })

  it('opens Prime for an Amrita account and sends REGEN to Amrita', () => {
    assert.equal(
      resolvePrimeAccessDecision({
        authStatus: 'signed-in',
        dbBackedPlan: 'amrita',
        dbPlanChecked: true,
      }),
      'launch',
    )
    assert.equal(
      resolvePrimeAccessDecision({
        authStatus: 'signed-in',
        dbBackedPlan: 'regen',
        dbPlanChecked: true,
      }),
      'upgrade',
    )
  })
})
