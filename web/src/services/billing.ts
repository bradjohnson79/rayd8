import { apiRequest } from './api'

export type CancellationReason =
  | 'too_expensive'
  | 'not_using_enough'
  | 'technical_issues'
  | 'didnt_see_results'
  | 'found_alternative'
  | 'other'

export type BillingPlan = 'regen' | 'amrita'

export type AccountHoldBlockReason =
  | 'already_paused'
  | 'cooldown'
  | 'cancel_scheduled'
  | 'payment_recovery'
  | 'no_subscription'

export interface BillingSubscriptionStatus {
  cancelAtPeriodEnd: boolean
  complimentaryThrough?: string | null
  currentPeriodEnd: string | null
  currentPeriodStart: string | null
  pendingDowngradePlan?: BillingPlan | null
  plan: BillingPlan
  status: string
  stripeSubscriptionId: string
}

export interface BillingAccountStatus {
  canPause: boolean
  canResume: boolean
  entitlementPlan: 'free' | BillingPlan
  pauseBlockReason: AccountHoldBlockReason | null
  pauseResumesAt: string | null
  pauseStartedAt: string | null
  paused: boolean
  paymentRecoveryRequired: boolean
  reason: string
  subscription: BillingSubscriptionStatus | null
}

export async function getBillingConfig() {
  return apiRequest<{
    stripeConfigured: boolean
    regenConfigured: boolean
    amritaConfigured: boolean
  }>('/v1/billing/config')
}

export async function getBillingSubscriptionStatus(token: string) {
  return apiRequest<BillingAccountStatus>('/v1/billing/subscription', undefined, token)
}

export async function pauseBillingSubscription(token: string) {
  return apiRequest<BillingAccountStatus>(
    '/v1/billing/pause',
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
    token,
  )
}

export async function resumeBillingSubscription(token: string) {
  return apiRequest<BillingAccountStatus>(
    '/v1/billing/resume',
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
    token,
  )
}

export async function createBillingPortal(token: string) {
  return apiRequest<{ portalUrl: string }>(
    '/v1/billing/portal',
    {
      method: 'POST',
      body: JSON.stringify({}),
    },
    token,
  )
}

export async function createBillingCheckout(
  plan: BillingPlan,
  token: string,
) {
  return apiRequest<{ checkoutUrl: string }>(
    '/v1/billing/checkout',
    {
      method: 'POST',
      body: JSON.stringify({ plan }),
    },
    token,
  )
}

export async function verifyBillingSession(sessionId: string, token: string) {
  return apiRequest<{
    alreadyProcessed: boolean
    plan: BillingPlan
    rewardfulConversionEligible: boolean
    status: 'active'
    stripeCustomerEmail: string | null
  }>(
    '/v1/billing/verify-session',
    {
      method: 'POST',
      body: JSON.stringify({ sessionId }),
    },
    token,
  )
}

export async function cancelBillingSubscription(
  input: {
    customMessage?: string
    reasons: CancellationReason[]
    userId: string
  },
  token: string,
) {
  return apiRequest<{
    cancelAtPeriodEnd: boolean
    currentPeriodEnd: string | null
    status: string
    stripeSubscriptionId: string
  }>(
    '/v1/billing/cancel',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token,
  )
}
