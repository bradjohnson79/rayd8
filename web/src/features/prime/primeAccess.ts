import type { PlanTier } from '../../app/types'

export function hasPrimePlanAccess(plan: PlanTier | null | undefined) {
  return plan === 'amrita'
}

export type PrimeAccessDecision = 'loading' | 'launch' | 'upgrade'

export function resolvePrimeAccessDecision(input: {
  authStatus: 'loading' | 'signed-in' | 'signed-out'
  dbBackedPlan: PlanTier | null
  dbPlanChecked: boolean
}): PrimeAccessDecision {
  if (input.authStatus === 'loading') {
    return 'loading'
  }

  if (input.authStatus !== 'signed-in') {
    return 'upgrade'
  }

  if (!input.dbPlanChecked) {
    return 'loading'
  }

  return hasPrimePlanAccess(input.dbBackedPlan) ? 'launch' : 'upgrade'
}
