import type { PlanTier } from '../../app/types'
import { resolvePrimeAccessDecision } from '../prime/primeAccess'

export const PRIME_DEMO_VIDEO_URL = ''

export const PRIME_UPGRADE_HREF = '/subscription?plan=amrita'
export const PRIME_LAUNCH_HREF = '/prime'

export type PrimePromoCta =
  | {
      disabled: true
      href: null
      kind: 'loading'
      label: 'Checking your membership'
    }
  | {
      disabled: false
      href: typeof PRIME_UPGRADE_HREF
      kind: 'upgrade'
      label: 'Experience RAYD8 Prime'
      supporting: 'Sign up or upgrade to RAYD8 Amrita to begin your personalized Prime experience.'
    }
  | {
      disabled: false
      href: typeof PRIME_LAUNCH_HREF
      kind: 'launch'
      label: 'Launch RAYD8 Prime'
      supporting: 'Your Amrita membership includes RAYD8 Prime.'
    }

export function resolvePrimePromoCta(input: {
  isAuthenticated: boolean
  isLoading: boolean
  plan: PlanTier | null
}): PrimePromoCta {
  if (input.isLoading) {
    return {
      disabled: true,
      href: null,
      kind: 'loading',
      label: 'Checking your membership',
    }
  }

  const decision = resolvePrimeAccessDecision({
    authStatus: input.isAuthenticated ? 'signed-in' : 'signed-out',
    dbBackedPlan: input.isAuthenticated ? input.plan : null,
    dbPlanChecked: true,
  })

  if (decision === 'launch') {
    return {
      disabled: false,
      href: PRIME_LAUNCH_HREF,
      kind: 'launch',
      label: 'Launch RAYD8 Prime',
      supporting: 'Your Amrita membership includes RAYD8 Prime.',
    }
  }

  return {
    disabled: false,
    href: PRIME_UPGRADE_HREF,
    kind: 'upgrade',
    label: 'Experience RAYD8 Prime',
    supporting: 'Sign up or upgrade to RAYD8 Amrita to begin your personalized Prime experience.',
  }
}

export function primeDemoIsAvailable(url = PRIME_DEMO_VIDEO_URL) {
  return url.trim().length > 0
}
