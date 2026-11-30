import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type { AuthUser } from '../../app/types'
import { getSidebarItems } from './sidebarItems.ts'

function user(plan: AuthUser['plan']): AuthUser {
  return {
    id: 'user-1',
    email: 'member@example.com',
    plan,
    isAuthenticated: true,
    role: 'member',
  }
}

describe('dashboard sidebar Prime entry', () => {
  it('places an included RAYD8 Prime section between HAMSA and AMRITA for Amrita members', () => {
    const labels = getSidebarItems(user('amrita')).map((item) => item.label)
    const hamsa = labels.indexOf('HAMSA')
    const prime = labels.indexOf('RAYD8 Prime')
    const amrita = labels.indexOf('AMRITA')
    assert.ok(hamsa >= 0 && prime === hamsa + 1 && amrita === prime + 1)

    const item = getSidebarItems(user('amrita')).find((entry) => entry.label === 'RAYD8 Prime')
    assert.equal(item?.included, true)
    assert.equal(item?.kind, 'section')
    assert.equal(item?.sectionId, 'prime')
    assert.equal(item?.to, '/dashboard#prime')
  })

  it('keeps RAYD8 Prime off REGEN, Premium, and free trial navigation', () => {
    for (const plan of ['regen', 'premium', 'free'] as const) {
      assert.equal(
        getSidebarItems(user(plan)).some((item) => item.label === 'RAYD8 Prime'),
        false,
      )
    }
  })
})
