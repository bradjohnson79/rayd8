import { Show, SignInButton, SignUpButton, UserButton } from '@clerk/react'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { Experience, PlanTier } from '../../app/types'
import { ConfirmModal } from '../../components/ConfirmModal'
import { GuideModal } from '../rayd8-player/GuideModal'
import { logExpressPlaybackDebug } from '../rayd8-player/expressPlaybackDebug'
import { ApiRequestError } from '../../services/api'
import {
  AUTH_LOADING_MESSAGE,
  SESSION_RESUME_MESSAGE,
  useAuthReadiness,
} from '../auth/useAuthReadiness'
import { useUpgradeNavigation } from '../auth/useUpgradeNavigation'
import {
  normalizePlaybackPlan,
  type PlaybackPlan,
  type PlaybackPlanInput,
} from '../../lib/resolvePlaybackAsset'
import {
  formatRuntimeClock,
  formatRuntimeLimit,
  formatUsagePercent,
} from '../../lib/formatUsageRuntime'
import { getMe } from '../../services/me'
import {
  getPlaybackAccess,
  type ExperienceAccessSummary,
} from '../../services/player'
import { markRayd8GuideSeen } from '../../services/settings'
import {
  getExperiencePreviewLimitContent,
  getTrialBlockContent,
  isFreeExperiencePreviewBlockReason,
  isTrialBlockReason,
  RESTRICTION_UPGRADE_ACTIONS,
  TRIAL_TOTAL_DAYS,
  TRIAL_TOTAL_HOURS,
  type TrialBlockReason,
  type TrialNotificationLevel,
  type UpgradeAction,
} from '../../services/trial'
import { trackUmamiEvent } from '../../services/umami'
import { getUsage, type UsageResponse } from '../../services/usage'
import { immersiveDashboardOutletScrollClassName } from '../dashboard/immersiveDashboardOutlet'
import { useTrialStatus } from '../dashboard/useTrialStatus'
import { useOptionalExpressNavigation } from '../dashboard/useExpressNavigation'
import {
  HAMSA_PREP_IMAGE,
  hamsaFeatureCallouts,
  hamsaPreviewCopy,
} from '../hamsa/hamsaContent'
import { AmritaLaunchBanner } from '../amrita'
import {
  AMRITA_CARD_IMAGE,
  amritaDescription,
  amritaMembershipBenefits,
} from '../amrita/amritaContent'
import { HamsaFullscreenSession } from '../hamsa/HamsaFullscreenSession'
import { useSession } from '../session/SessionProvider'
import { Rayd8ExpressInstallCard } from './Rayd8ExpressInstallCard'

interface Rayd8DashboardProps {
  adminAccessMode?: boolean
  adminExperience?: Experience
  adminModeLabel?: string
  forcedPlan?: PlaybackPlanInput
}

type SectionTone = 'amrita' | 'expansion' | 'hamsa' | 'premium' | 'prime' | 'regen'
const clerkEnabled = Boolean(import.meta.env.VITE_CLERK_PUBLISHABLE_KEY)
const DASHBOARD_EXPERIENCES: Experience[] = ['expansion', 'premium', 'regen']
const GUIDE_MODAL_TRANSITION_MS = 220
const RAYD8_GUIDE_STORAGE_KEY = 'rayd8_guide_seen'

function formatTrialHours(hoursRemaining?: number) {
  if (typeof hoursRemaining !== 'number') {
    return null
  }

  return hoursRemaining.toFixed(1)
}

function getTrialDashboardWarnings(input: {
  daysRemaining?: number
  hoursRemaining?: number
}) {
  const warnings: string[] = []

  if (typeof input.daysRemaining === 'number' && input.daysRemaining > 0 && input.daysRemaining <= 3) {
    warnings.push('Your free trial expires soon.')
  }

  if (typeof input.hoursRemaining === 'number' && input.hoursRemaining > 0 && input.hoursRemaining <= 5) {
    warnings.push('Less than 5 trial hours remain.')
  }

  return warnings
}

function formatWholeHours(seconds: number | null) {
  return Math.floor(Math.max(0, seconds ?? 0) / 3600).toLocaleString()
}

function getTrialBannerTone(level: TrialNotificationLevel | undefined) {
  switch (level) {
    case 'CRITICAL':
      return 'border-rose-300/25 bg-rose-950/40 text-rose-100'
    case 'HIGH':
      return 'border-amber-300/25 bg-amber-950/30 text-amber-100'
    case 'MEDIUM':
      return 'border-emerald-200/20 bg-emerald-950/18 text-white'
    default:
      return 'border-white/10 bg-white/[0.04] text-white'
  }
}

function getAuthPromptMessage(status: ReturnType<typeof useAuthReadiness>['status']) {
  return status === 'loading' ? AUTH_LOADING_MESSAGE : SESSION_RESUME_MESSAGE
}

function markGuideSeenLocally() {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(RAYD8_GUIDE_STORAGE_KEY, 'true')
}

function getTrialBlockReasonFromError(error: unknown): TrialBlockReason | null {
  if (error instanceof ApiRequestError && isTrialBlockReason(error.code ?? '')) {
    return error.code as TrialBlockReason
  }

  if (error instanceof Error && isTrialBlockReason(error.message)) {
    return error.message
  }

  return null
}

export function Rayd8Dashboard({
  adminAccessMode = false,
  adminExperience,
  adminModeLabel = 'Admin Access',
  forcedPlan = null,
}: Rayd8DashboardProps) {
  const { authUser, getTokenSafe, status } = useAuthReadiness()
  const navigateToUpgrade = useUpgradeNavigation()
  const effectivePlan = normalizePlaybackPlan(forcedPlan ?? authUser?.plan ?? 'free')
  const isPreviewMode = forcedPlan !== null

  return (
    <MemberDashboardLaunchpad
      effectivePlan={effectivePlan}
      adminAccessMode={adminAccessMode}
      adminExperience={adminExperience}
      adminModeLabel={adminModeLabel}
      authStatus={status}
      getTokenSafe={getTokenSafe}
      isPreviewMode={isPreviewMode}
      navigateToUpgrade={navigateToUpgrade}
      user={authUser}
    />
  )
}

function MemberDashboardLaunchpad({
  adminAccessMode = false,
  adminExperience,
  adminModeLabel,
  authStatus,
  effectivePlan,
  getTokenSafe,
  isPreviewMode = false,
  navigateToUpgrade,
  user,
}: {
  adminAccessMode?: boolean
  adminExperience?: Experience
  adminModeLabel: string
  authStatus: ReturnType<typeof useAuthReadiness>['status']
  effectivePlan: PlaybackPlan
  getTokenSafe: ReturnType<typeof useAuthReadiness>['getTokenSafe']
  isPreviewMode?: boolean
  navigateToUpgrade: ReturnType<typeof useUpgradeNavigation>
  user: ReturnType<typeof useAuthReadiness>['authUser']
}) {
  const trialStatus = useTrialStatus()
  const navigate = useNavigate()
  const { experienceAccess, isActive: sessionIsActive, startSession, updateExperienceAccess } = useSession()
  const expressNavigation = useOptionalExpressNavigation()
  const [checkingExperience, setCheckingExperience] = useState<Experience | null>(null)
  const [experiencePrompts, setExperiencePrompts] = useState<Partial<Record<Experience, string>>>({})
  const [guidePendingExperience, setGuidePendingExperience] = useState<Experience | null>(null)
  const [isGuideClosing, setIsGuideClosing] = useState(false)
  const [isSubmittingGuide, setIsSubmittingGuide] = useState(false)
  const [hamsaSessionOpen, setHamsaSessionOpen] = useState(false)
  const [memberGuideSeenAt, setMemberGuideSeenAt] = useState<string | Date | null | undefined>(undefined)
  const [usageSnapshot, setUsageSnapshot] = useState<UsageResponse | null>(null)
  const [trialBlockReason, setTrialBlockReason] = useState<TrialBlockReason | null>(null)
  const guideConfirmedRef = useRef(false)
  const amritaDashboardTrackedRef = useRef(false)
  const usageHydratedFromMeRef = useRef(false)
  const adminAccessActive = adminAccessMode && user?.role === 'admin'
  const membershipHydrated = adminAccessActive || isPreviewMode || usageSnapshot !== null
  const resolvedMembershipPlan: PlanTier = isPreviewMode
    ? effectivePlan
    : usageSnapshot?.plan ?? user?.plan ?? effectivePlan
  const resolvedPlan = normalizePlaybackPlan(resolvedMembershipPlan)
  const displayUser = user ? { ...user, plan: resolvedMembershipPlan } : user
  const isAmritaMember =
    membershipHydrated && !adminAccessActive && !isPreviewMode && resolvedMembershipPlan === 'amrita'
  const membershipLoadingPrompt = membershipHydrated ? null : 'Checking your membership and access...'
  const trialDashboardWarnings = getTrialDashboardWarnings({
    daysRemaining: trialStatus?.days_remaining,
    hoursRemaining: trialStatus?.hours_remaining,
  })

  useEffect(() => {
    if (authStatus !== 'signed-in' || adminAccessActive) {
      setCheckingExperience(null)
      setGuidePendingExperience(null)
      setIsGuideClosing(false)
      setIsSubmittingGuide(false)
      setMemberGuideSeenAt(undefined)
      setUsageSnapshot(null)
      usageHydratedFromMeRef.current = false
      return
    }

    let cancelled = false

    async function hydrateAccess() {
      try {
        const tokenResult = await getTokenSafe()

        if (!tokenResult.token) {
          return
        }

        const response = await getMe(tokenResult.token)

        if (!cancelled) {
          updateExperienceAccess(response.access.expansion)
          updateExperienceAccess(response.access.premium)
          updateExperienceAccess(response.access.regen)
          setMemberGuideSeenAt(response.user?.hasSeenRayd8GuideAt ?? null)
          setUsageSnapshot({
            access: response.access,
            plan: response.user?.plan ?? effectivePlan,
            usage: response.usage,
          })
          usageHydratedFromMeRef.current = true
        }
      } finally {
        if (!cancelled) {
          setCheckingExperience(null)
        }
      }
    }

    setCheckingExperience('premium')
    void hydrateAccess()

    return () => {
      cancelled = true
    }
  }, [adminAccessActive, authStatus, effectivePlan, getTokenSafe, updateExperienceAccess])

  useEffect(() => {
    if (adminAccessActive || isPreviewMode || authStatus !== 'signed-in' || sessionIsActive) {
      if (authStatus !== 'signed-in') {
        setUsageSnapshot(null)
        usageHydratedFromMeRef.current = false
      }
      return
    }

    let cancelled = false
    let intervalId: number | null = null

    const hydrateUsage = async () => {
      const tokenResult = await getTokenSafe()

      if (!tokenResult.token || cancelled) {
        return
      }

      try {
        const response = await getUsage(tokenResult.token)

        if (cancelled) {
          return
        }

        updateExperienceAccess(response.access.expansion)
        updateExperienceAccess(response.access.premium)
        updateExperienceAccess(response.access.regen)
        setUsageSnapshot(response)
      } catch {
        // Keep polling best-effort so the dashboard can continue rendering existing data.
      }
    }

    const startInterval = () => {
      if (intervalId !== null) {
        return
      }
      intervalId = window.setInterval(() => {
        void hydrateUsage()
      }, 15_000)
    }

    const stopInterval = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId)
        intervalId = null
      }
    }

    const isVisible = () =>
      typeof document === 'undefined' ? true : document.visibilityState === 'visible'

    if (!usageHydratedFromMeRef.current) {
      void hydrateUsage()
    } else {
      usageHydratedFromMeRef.current = false
    }

    if (isVisible()) {
      startInterval()
    }

    const handleVisibilityChange = () => {
      if (cancelled) {
        return
      }
      if (isVisible()) {
        void hydrateUsage()
        startInterval()
      } else {
        stopInterval()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      cancelled = true
      stopInterval()
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [adminAccessActive, authStatus, getTokenSafe, isPreviewMode, sessionIsActive, updateExperienceAccess])

  useEffect(() => {
    setCheckingExperience(null)
    setExperiencePrompts({})
  }, [effectivePlan])

  useEffect(() => {
    if (!isAmritaMember || amritaDashboardTrackedRef.current) {
      return
    }

    amritaDashboardTrackedRef.current = true
    trackUmamiEvent('amrita_dashboard_opened', {
      location: 'member_dashboard',
      plan: resolvedMembershipPlan,
    })
  }, [isAmritaMember, resolvedMembershipPlan])

  const expansionAccess = experienceAccess.expansion ?? usageSnapshot?.access.expansion ?? null
  const premiumAccess = experienceAccess.premium ?? usageSnapshot?.access.premium ?? null
  const regenAccess = experienceAccess.regen ?? usageSnapshot?.access.regen ?? null
  const previewPremiumAllowed = resolvedPlan === 'regen'
  const previewRegenAllowed = resolvedPlan === 'regen'
  const expansionAllowed = adminAccessActive || isPreviewMode ? true : Boolean(expansionAccess?.allowed ?? true)
  const premiumAllowed = adminAccessActive
    ? true
    : isPreviewMode
      ? previewPremiumAllowed
      : Boolean(premiumAccess?.allowed)
  const regenAllowed = adminAccessActive
    ? true
    : isPreviewMode
      ? previewRegenAllowed
      : Boolean(regenAccess?.allowed)
  const premiumTrialAvailable =
    !adminAccessActive &&
    resolvedPlan === 'free' &&
    (isPreviewMode ? true : (premiumAccess?.remainingSeconds ?? 3600) >= 30)
  const regenTrialAvailable =
    !adminAccessActive &&
    resolvedPlan === 'free' &&
    (isPreviewMode ? true : (regenAccess?.remainingSeconds ?? 3600) >= 30)
  const hamsaEntitled =
    membershipHydrated &&
    !adminAccessActive &&
    !isPreviewMode &&
    (resolvedMembershipPlan === 'regen' || resolvedMembershipPlan === 'amrita')
  const hamsaSectionVisible = !adminExperience && (hamsaEntitled || (isPreviewMode && resolvedPlan === 'regen'))
  const expansionCtaLabel =
    adminAccessActive
      ? 'Start Admin Session'
      : checkingExperience === 'expansion' && !expansionAccess
      ? 'Checking access...'
      : expansionAllowed
        ? 'Start Session'
        : 'Upgrade to REGEN'
  const premiumCtaLabel =
    adminAccessActive
      ? 'Start Admin Session'
      : checkingExperience === 'premium' && !premiumAccess
      ? 'Checking access...'
      : !membershipHydrated
        ? 'Checking access...'
      : premiumTrialAvailable
        ? 'Try Premium (1 hour)'
        : premiumAllowed
          ? 'Start Session'
          : 'Upgrade to REGEN'
  const regenCtaLabel =
    adminAccessActive
      ? 'Start Admin Session'
      : checkingExperience === 'regen' && !regenAccess
      ? 'Checking access...'
      : !membershipHydrated
        ? 'Checking access...'
      : regenTrialAvailable
        ? 'Try REGEN (1 hour)'
        : regenAllowed
        ? 'Start Session'
        : 'Upgrade to REGEN'
  const sessionStartOptions = useMemo(
    () =>
      adminAccessActive || (isPreviewMode && user?.role === 'admin')
        ? { source: 'admin' as const }
        : undefined,
    [adminAccessActive, isPreviewMode, user?.role],
  )
  const visibleExperiences = adminExperience ? [adminExperience] : DASHBOARD_EXPERIENCES
  const closeExpressSidebar = expressNavigation?.closeSidebar
  const runAfterExpressSidebarClose = useCallback(
    (callback: () => void) => {
      closeExpressSidebar?.()
      callback()
    },
    [closeExpressSidebar],
  )

  const startAdminSession = useCallback(
    (experience: Experience) => {
      trackUmamiEvent('admin_session_started', {
        experience,
        playbackMode: 'admin',
        sessionSource: 'admin',
      })
      logExpressPlaybackDebug('session_launch', { experience, source: 'admin' })
      runAfterExpressSidebarClose(() => startSession(experience, { source: 'admin' }))
    },
    [runAfterExpressSidebarClose, startSession],
  )

  const openGuideModal = useCallback((experience: Experience) => {
    guideConfirmedRef.current = false
    setGuidePendingExperience(experience)
    setIsGuideClosing(false)
    setIsSubmittingGuide(false)
    trackUmamiEvent('guide_shown', { experience })
  }, [])

  useEffect(() => {
    if (!guidePendingExperience) {
      return
    }

    const trackGuideAbandoned = () => {
      if (guideConfirmedRef.current) {
        return
      }

      trackUmamiEvent('guide_abandoned', { experience: guidePendingExperience })
      guideConfirmedRef.current = true
    }

    window.addEventListener('beforeunload', trackGuideAbandoned)
    window.addEventListener('pagehide', trackGuideAbandoned)

    return () => {
      window.removeEventListener('beforeunload', trackGuideAbandoned)
      window.removeEventListener('pagehide', trackGuideAbandoned)
      trackGuideAbandoned()
    }
  }, [guidePendingExperience])

  const startGuideApprovedSession = useCallback(
    (experience: Experience) => {
      logExpressPlaybackDebug('session_launch', {
        experience,
        source: sessionStartOptions?.source ?? 'member',
      })
      runAfterExpressSidebarClose(() => startSession(experience, sessionStartOptions))
    },
    [runAfterExpressSidebarClose, sessionStartOptions, startSession],
  )

  const maybeStartGuideCheckedSession = useCallback(
    async (experience: Experience, token: string) => {
      if (user?.role === 'admin') {
        startGuideApprovedSession(experience)
        return
      }

      let resolvedGuideSeenAt = memberGuideSeenAt

      if (resolvedGuideSeenAt === undefined) {
        try {
          const response = await getMe(token)
          resolvedGuideSeenAt = response.user?.hasSeenRayd8GuideAt ?? null
          setMemberGuideSeenAt(resolvedGuideSeenAt)
        } catch {
          resolvedGuideSeenAt = null
        }
      }

      if (!resolvedGuideSeenAt) {
        openGuideModal(experience)
        return
      }

      startGuideApprovedSession(experience)
    },
    [memberGuideSeenAt, openGuideModal, startGuideApprovedSession, user?.role],
  )

  const handleExpansionClick = useCallback(async () => {
    setCheckingExperience('expansion')
    setExperiencePrompts((currentValue) => ({
      ...currentValue,
      expansion: undefined,
    }))

    try {
      if (authStatus !== 'signed-in') {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          expansion: getAuthPromptMessage(authStatus),
        }))
        return
      }

      if (adminAccessActive) {
        startAdminSession('expansion')
        return
      }

      const tokenResult = await getTokenSafe()

      if (!tokenResult.token) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          expansion: getAuthPromptMessage(authStatus),
        }))
        return
      }

      const response = await getPlaybackAccess('expansion', tokenResult.token)
      updateExperienceAccess(response.access)

      if (!response.access.allowed) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          expansion:
            isFreeExperiencePreviewBlockReason(response.access.blockReason)
              ? getExperiencePreviewLimitContent().description
              : 'Expansion access could not be verified right now.',
        }))
        return
      }

      await maybeStartGuideCheckedSession('expansion', tokenResult.token)
    } catch (error) {
      const trialReason = getTrialBlockReasonFromError(error)

      if (trialReason) {
        setTrialBlockReason(trialReason)
        return
      }

      if (error instanceof ApiRequestError && error.status === 401) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          expansion: SESSION_RESUME_MESSAGE,
        }))
        return
      }

      setExperiencePrompts((currentValue) => ({
        ...currentValue,
        expansion:
          error instanceof Error ? error.message : 'Expansion access could not be verified right now.',
      }))
    } finally {
      setCheckingExperience(null)
    }
  }, [
    adminAccessActive,
    authStatus,
    getTokenSafe,
    maybeStartGuideCheckedSession,
    startAdminSession,
    updateExperienceAccess,
  ])

  const handlePremiumClick = useCallback(async () => {
    setCheckingExperience('premium')
    setExperiencePrompts((currentValue) => ({
      ...currentValue,
      premium: undefined,
    }))

    try {
      if (authStatus !== 'signed-in') {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          premium: getAuthPromptMessage(authStatus),
        }))
        return
      }

      if (adminAccessActive) {
        startAdminSession('premium')
        return
      }

      const tokenResult = await getTokenSafe()

      if (!tokenResult.token) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          premium: getAuthPromptMessage(authStatus),
        }))
        return
      }

      const response = await getPlaybackAccess('premium', tokenResult.token)
      updateExperienceAccess(response.access)

      if (isPreviewMode && !previewPremiumAllowed && !premiumTrialAvailable) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          premium: 'This preview plan does not unlock Premium. Upgrade to continue.',
        }))
        return
      }

      if (!response.access.allowed && !premiumTrialAvailable) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          premium: isFreeExperiencePreviewBlockReason(response.access.blockReason)
            ? getExperiencePreviewLimitContent().description
            : 'Your Premium allowance is unavailable for this plan. Upgrade to continue.',
        }))
        return
      }

      await maybeStartGuideCheckedSession('premium', tokenResult.token)
    } catch (error) {
      const trialReason = getTrialBlockReasonFromError(error)

      if (trialReason) {
        setTrialBlockReason(trialReason)
        return
      }

      if (error instanceof ApiRequestError && error.status === 401) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          premium: SESSION_RESUME_MESSAGE,
        }))
        return
      }

      setExperiencePrompts((currentValue) => ({
        ...currentValue,
        premium:
          error instanceof Error
            ? error.message
            : 'Premium access could not be verified right now.',
      }))
    } finally {
      setCheckingExperience(null)
    }
  }, [
    authStatus,
    adminAccessActive,
    getTokenSafe,
    isPreviewMode,
    maybeStartGuideCheckedSession,
    premiumTrialAvailable,
    previewPremiumAllowed,
    startAdminSession,
    updateExperienceAccess,
  ])

  const handleRegenClick = useCallback(async () => {
    setCheckingExperience('regen')
    setExperiencePrompts((currentValue) => ({
      ...currentValue,
      regen: undefined,
    }))

    try {
      if (authStatus !== 'signed-in') {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          regen: getAuthPromptMessage(authStatus),
        }))
        return
      }

      if (adminAccessActive) {
        startAdminSession('regen')
        return
      }

      const tokenResult = await getTokenSafe()

      if (!tokenResult.token) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          regen: getAuthPromptMessage(authStatus),
        }))
        return
      }

      const response = await getPlaybackAccess('regen', tokenResult.token)
      updateExperienceAccess(response.access)

      if (isPreviewMode && !previewRegenAllowed && !regenTrialAvailable) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          regen: 'This preview plan does not unlock REGEN. Upgrade to continue.',
        }))
        return
      }

      if (!response.access.allowed && !regenTrialAvailable) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          regen: isFreeExperiencePreviewBlockReason(response.access.blockReason)
            ? getExperiencePreviewLimitContent().description
            : 'Your REGEN allowance is unavailable for this plan. Upgrade to continue.',
        }))
        return
      }

      await maybeStartGuideCheckedSession('regen', tokenResult.token)
    } catch (error) {
      const trialReason = getTrialBlockReasonFromError(error)

      if (trialReason) {
        setTrialBlockReason(trialReason)
        return
      }

      if (error instanceof ApiRequestError && error.status === 401) {
        setExperiencePrompts((currentValue) => ({
          ...currentValue,
          regen: SESSION_RESUME_MESSAGE,
        }))
        return
      }

      setExperiencePrompts((currentValue) => ({
        ...currentValue,
        regen:
          error instanceof Error ? error.message : 'REGEN access could not be verified right now.',
      }))
    } finally {
      setCheckingExperience(null)
    }
  }, [
    authStatus,
    adminAccessActive,
    getTokenSafe,
    isPreviewMode,
    maybeStartGuideCheckedSession,
    previewRegenAllowed,
    regenTrialAvailable,
    startAdminSession,
    updateExperienceAccess,
  ])

  const handleGuidePrimary = useCallback(() => {
    if (!guidePendingExperience || isSubmittingGuide) {
      return
    }

    guideConfirmedRef.current = true
    setIsSubmittingGuide(true)
    markGuideSeenLocally()
    setMemberGuideSeenAt((currentValue) => currentValue ?? new Date().toISOString())
    trackUmamiEvent('guide_started_session', { experience: guidePendingExperience })

    void getTokenSafe().then((tokenResult) => {
      if (!tokenResult.token) {
        return
      }

      void markRayd8GuideSeen(tokenResult.token)
        .then((response) => {
          setMemberGuideSeenAt(response.settings.hasSeenRayd8GuideAt ?? new Date().toISOString())
        })
        .catch((error) => {
          if (import.meta.env.DEV) {
            console.warn('[guide] unable to persist seen state', error)
          }
        })
    })

    setIsGuideClosing(true)

    const pendingExperience = guidePendingExperience
    window.setTimeout(() => {
      setGuidePendingExperience(null)
      setIsGuideClosing(false)
      setIsSubmittingGuide(false)
      startGuideApprovedSession(pendingExperience)
    }, GUIDE_MODAL_TRANSITION_MS)
  }, [getTokenSafe, guidePendingExperience, isSubmittingGuide, startGuideApprovedSession])

  const handleHamsaStart = useCallback(() => {
    if (!hamsaEntitled) {
      return
    }

    trackUmamiEvent('hamsa_session_started', {
      plan: resolvedMembershipPlan,
      source: 'member_dashboard',
    })
    logExpressPlaybackDebug('session_launch', { experience: 'hamsa', source: 'member_dashboard' })
    runAfterExpressSidebarClose(() => setHamsaSessionOpen(true))
  }, [resolvedMembershipPlan, hamsaEntitled, runAfterExpressSidebarClose])

  const handleAmritaMainMenuOpen = useCallback(() => {
    if (!isAmritaMember) {
      return
    }

    trackUmamiEvent('amrita_main_menu_opened', {
      location: 'dashboard_card',
      plan: resolvedMembershipPlan,
    })
    runAfterExpressSidebarClose(() => navigate('/amrita-dashboard'))
  }, [isAmritaMember, navigate, runAfterExpressSidebarClose, resolvedMembershipPlan])

  const handleAmritaUpgrade = useCallback(() => {
    trackUmamiEvent('amrita_upgrade_clicked', {
      location: resolvedMembershipPlan === 'regen' ? 'regen_dashboard_upgrade_card' : 'dashboard_amrita_section',
      plan: resolvedMembershipPlan,
    })
    void navigateToUpgrade({ targetPath: '/subscription?plan=amrita' })
  }, [resolvedMembershipPlan, navigateToUpgrade])

  const handleRegenUpgrade = useCallback(() => {
    trackUmamiEvent('upgrade_click', {
      location: 'dashboard_trial_restriction',
      plan: resolvedMembershipPlan,
    })
    void navigateToUpgrade({ targetPath: '/subscription?plan=regen' })
  }, [navigateToUpgrade, resolvedMembershipPlan])

  return (
    <div className={immersiveDashboardOutletScrollClassName} id="member-dashboard-scroll">
      <MemberAccountCluster effectivePlan={resolvedPlan} user={displayUser} />
      {adminAccessActive ? <AdminAccessModeBadge label={adminModeLabel} /> : null}
      {!adminAccessActive && !isPreviewMode ? (
        <div className="relative z-20 mx-auto max-w-7xl px-4 pt-[calc(6rem+env(safe-area-inset-top))] sm:px-6 sm:pt-[calc(7rem+env(safe-area-inset-top))] lg:px-8">
          <div className="grid gap-5 sm:gap-6">
            <Rayd8ExpressInstallCard />
            {membershipHydrated && resolvedMembershipPlan === 'free' ? (
              <AmritaLaunchBanner location="member_dashboard" />
            ) : null}
            {isAmritaMember ? <AmritaMemberBadge /> : null}
            {membershipHydrated && resolvedMembershipPlan === 'regen' ? (
              <AmritaUpgradeCard onUpgrade={handleAmritaUpgrade} />
            ) : null}
            {membershipHydrated && trialStatus?.plan === 'free_trial' ? (
              <div
                className={[
                  'rounded-[1.6rem] border px-5 py-4 shadow-[0_18px_60px_rgba(0,0,0,0.18)] backdrop-blur-xl sm:px-6',
                  getTrialBannerTone(trialStatus.notification?.level),
                ].join(' ')}
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-[0.32em] text-emerald-200/70">
                      Free Trial Status
                    </p>
                    <p className="mt-2 text-base font-medium text-white sm:text-lg">
                      {trialDashboardWarnings[0] ?? trialStatus.notification?.message ?? 'Your free trial is active.'}
                    </p>
                    <div className="mt-3 grid gap-2 text-sm text-slate-200/90 sm:grid-cols-2">
                      <p className="rounded-2xl border border-white/10 bg-black/15 px-3 py-2">
                        Days Remaining:{' '}
                        <span className="font-semibold text-white">
                          {typeof trialStatus.days_remaining === 'number'
                            ? `${trialStatus.days_remaining} / ${TRIAL_TOTAL_DAYS}`
                            : 'Unavailable'}
                        </span>
                      </p>
                      <p className="rounded-2xl border border-white/10 bg-black/15 px-3 py-2">
                        Hours Remaining:{' '}
                        <span className="font-semibold text-white">
                          {formatTrialHours(trialStatus.hours_remaining)
                            ? `${formatTrialHours(trialStatus.hours_remaining)} / ${TRIAL_TOTAL_HOURS}`
                            : 'Unavailable'}
                        </span>
                      </p>
                    </div>
                    {trialDashboardWarnings.length > 1 ? (
                      <p className="mt-2 text-sm text-amber-100">{trialDashboardWarnings[1]}</p>
                    ) : null}
                    <p className="mt-2 text-xs text-slate-300/75">
                      {typeof trialStatus.days_remaining === 'number'
                        ? `${trialStatus.days_remaining} day${trialStatus.days_remaining === 1 ? '' : 's'} remaining`
                        : 'Trial countdown unavailable'}
                      {formatTrialHours(trialStatus.hours_remaining)
                        ? ` • ${formatTrialHours(trialStatus.hours_remaining)} hours remaining`
                        : ''}
                    </p>
                  </div>

                  <button
                    className="inline-flex items-center justify-center rounded-full bg-[linear-gradient(135deg,rgba(16,185,129,0.95),rgba(59,130,246,0.92))] px-5 py-3 text-sm font-medium text-white shadow-[0_16px_45px_rgba(16,185,129,0.22)] transition hover:-translate-y-0.5"
                    onClick={() => void navigateToUpgrade()}
                    type="button"
                  >
                    Upgrade Now
                  </button>
                </div>
              </div>
            ) : null}
            {usageSnapshot ? (
              <DashboardUsageSummary access={usageSnapshot.access} plan={usageSnapshot.plan} />
            ) : null}
          </div>
        </div>
      ) : null}
      {visibleExperiences.map((experience) => {
        if (experience === 'expansion') {
          return (
            <ExpansionSection
              access={expansionAccess}
              adminAccessMode={adminAccessActive}
              ctaLabel={expansionCtaLabel}
              disabled={
                adminAccessActive || isPreviewMode
                  ? false
                  : checkingExperience === 'expansion' && !expansionAccess
              }
              key={experience}
              prompt={experiencePrompts.expansion ?? null}
              onClick={handleExpansionClick}
            />
          )
        }

        if (experience === 'premium') {
          return (
            <PremiumSection
              access={premiumAccess}
              adminAccessMode={adminAccessActive}
              ctaLabel={premiumCtaLabel}
              effectivePlan={resolvedPlan}
              isChecking={
                adminAccessActive || isPreviewMode
                  ? false
                  : !membershipHydrated || (checkingExperience === 'premium' && !premiumAccess)
              }
              key={experience}
              prompt={membershipLoadingPrompt ?? experiencePrompts.premium ?? null}
              trialAvailable={premiumTrialAvailable}
              onClick={handlePremiumClick}
            />
          )
        }

        return (
          <RegenSection
            access={regenAccess}
            adminAccessMode={adminAccessActive}
            ctaLabel={regenCtaLabel}
            effectivePlan={resolvedPlan}
            isChecking={
              adminAccessActive || isPreviewMode
                ? false
                  : !membershipHydrated || (checkingExperience === 'regen' && !regenAccess)
            }
            key={experience}
            prompt={membershipLoadingPrompt ?? experiencePrompts.regen ?? null}
            trialAvailable={regenTrialAvailable}
            onClick={handleRegenClick}
          />
        )
      })}
      {hamsaSectionVisible ? (
        <HamsaDashboardSection
          ctaLabel={hamsaEntitled ? 'Start Session' : 'Preview Only'}
          ctaTone={hamsaEntitled ? 'active' : 'disabled'}
          onStart={handleHamsaStart}
        />
      ) : null}
      {isAmritaMember ? <PrimeDashboardSection onOpen={() => navigate('/prime')} /> : null}
      {adminExperience || !membershipHydrated ? null : isAmritaMember ? (
        <AmritaDashboardSection onOpen={handleAmritaMainMenuOpen} />
      ) : resolvedMembershipPlan === 'regen' ? null : (
        <AmritaComingSoonSection onUpgrade={handleAmritaUpgrade} />
      )}
      <ConfirmModal
        description={trialBlockReason ? getTrialBlockContent(trialBlockReason).description : ''}
        onPrimary={handleRegenUpgrade}
        onSecondary={() => setTrialBlockReason(null)}
        open={trialBlockReason !== null}
        primaryActions={
          <RestrictionUpgradeActions
            actions={RESTRICTION_UPGRADE_ACTIONS}
            onSelect={(targetPath) => {
              if (targetPath.includes('plan=amrita')) {
                handleAmritaUpgrade()
                return
              }
              handleRegenUpgrade()
            }}
          />
        }
        primaryLabel="Upgrade Now"
        secondaryLabel="Not Now"
        title={trialBlockReason ? getTrialBlockContent(trialBlockReason).title : 'Trial limit reached'}
      />
      {guidePendingExperience ? (
        <GuideModal
          isClosing={isGuideClosing}
          isSubmitting={isSubmittingGuide}
          mode="first_time"
          onPrimary={handleGuidePrimary}
        />
      ) : null}
      {hamsaSessionOpen ? (
        <HamsaFullscreenSession onClose={() => setHamsaSessionOpen(false)} />
      ) : null}
    </div>
  )
}

function HamsaDashboardSection({
  ctaLabel,
  ctaTone,
  onStart,
}: {
  ctaLabel: string
  ctaTone: 'active' | 'disabled'
  onStart: () => void
}) {
  return (
    <ExperienceSection
      bodyPrimary={hamsaPreviewCopy.body}
      bodySecondary={hamsaPreviewCopy.detail}
      ctaLabel={ctaLabel}
      ctaTone={ctaTone}
      id="hamsa"
      imageAlt="HAMSA virtual healing hand preview"
      imageSrc={HAMSA_PREP_IMAGE}
      onClick={onStart}
      showcaseSubtitle={hamsaPreviewCopy.subtitle}
      showcaseTitle="Virtual Healing Hand"
      tags={hamsaFeatureCallouts.slice(0, 3)}
      title={hamsaPreviewCopy.title}
      tone="hamsa"
    />
  )
}

function PrimeDashboardSection({ onOpen }: { onOpen: () => void }) {
  return (
    <ExperienceSection
      bodyPrimary="RAYD8® Prime introduces a personalized approach to the RAYD8 experience through an intelligent session configuration system. Communicate your intentions with the Prime Agent and create customized sessions featuring intention-specific RAYD8 Image Glyphs, Assumption Sigils, personalized appearance, Cymatics, meditation audio and configurable visual effects."
      bodySecondary="Choose an AI-guided session or manually configure your experience through the RAYD8 Prime Control Panel."
      ctaLabel="Open RAYD8 Prime"
      ctaTone="active"
      id="prime"
      imageAlt="RAYD8 Prime session visualizer"
      imageSrc="/prime/session-card.jpg"
      onClick={onOpen}
      showcaseSubtitle="Personalized session"
      showcaseTitle="RAYD8® PRIME"
      tags={[
        'AI-Guided Sessions',
        'Personalized Image Glyphs',
        'Assumption Sigils',
        'Personalized Appearance',
        'Meditation Audio',
        'Custom Session Configuration',
      ]}
      title="RAYD8® Prime"
      tone="prime"
    />
  )
}

function AmritaMemberBadge() {
  return (
    <div className="rounded-[1.6rem] border border-cyan-100/25 bg-cyan-100/[0.08] px-5 py-4 text-white shadow-[0_18px_60px_rgba(8,145,178,0.16)] backdrop-blur-2xl sm:px-6">
      <p className="text-[10px] font-semibold uppercase tracking-[0.36em] text-cyan-100/75">
        AMRITA MEMBER
      </p>
      <p className="mt-2 text-sm leading-6 text-slate-200">
        Your flagship membership includes RAYD8 Prime, unlimited HAMSA, and unlimited AMRITA.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {['RAYD8 Prime', 'Unlimited HAMSA', 'Unlimited AMRITA', '500 Monthly Hours'].map((item) => (
          <span
            className="inline-flex rounded-full bg-cyan-100/10 px-3 py-1 text-[11px] uppercase tracking-[0.18em] text-cyan-50"
            key={item}
          >
            {item}
          </span>
        ))}
      </div>
    </div>
  )
}

function AmritaUpgradeCard({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <section className="rounded-[1.6rem] border border-cyan-100/20 bg-[linear-gradient(135deg,rgba(8,145,178,0.18),rgba(88,28,135,0.16),rgba(5,7,12,0.72))] px-5 py-5 text-white shadow-[0_18px_64px_rgba(8,145,178,0.14)] backdrop-blur-2xl sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] uppercase tracking-[0.32em] text-cyan-100/70">Upgrade To AMRITA</p>
          <p className="mt-2 max-w-2xl text-sm leading-7 text-slate-200">
            Unlock RAYD8 Prime, unlimited HAMSA, and unlimited AMRITA with our most advanced membership.
          </p>
        </div>
        <button
          className="inline-flex items-center justify-center rounded-full bg-cyan-200 px-5 py-3 text-xs font-semibold uppercase tracking-[0.22em] text-slate-950 shadow-[0_18px_48px_rgba(103,232,249,0.22)] transition hover:bg-cyan-100"
          onClick={onUpgrade}
          type="button"
        >
          Upgrade To AMRITA
        </button>
      </div>
    </section>
  )
}

function AmritaDashboardSection({ onOpen }: { onOpen: () => void }) {
  return (
    <SectionLayout background={<SectionBackground tone="amrita" />} id="amrita">
      <div className="mx-auto w-full max-w-7xl px-6 sm:px-8 lg:px-12">
        <div className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.34em] text-cyan-100/70">AMRITA dashboard</p>
            <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white sm:text-5xl xl:text-[3.5rem]">
              RAYD8 Amrita
            </h1>
          </div>
          <SectionCtaButton label="Access Amrita Main Menu" onClick={onOpen} tone="active" />
        </div>

        <div className="grid w-full items-center gap-10 lg:grid-cols-[minmax(0,720px)_minmax(0,520px)] lg:gap-16">
          <ExperienceShowcase
            imageAlt="RAYD8 Amrita main menu preview"
            imageSrc={AMRITA_CARD_IMAGE}
            subtitle="Complete ecosystem access"
            title="RAYD8 AMRITA"
            tone="amrita"
          />
          <div className="flex max-w-[520px] flex-col gap-8">
            <div className="flex flex-wrap gap-2">
              {['500 Monthly Hours', 'RAYD8 Prime', 'Unlimited HAMSA', 'Unlimited AMRITA'].map((tag) => (
                <FeatureTag key={tag}>{tag}</FeatureTag>
              ))}
            </div>
            <div className="border-t border-white/10 pt-6">
              <p className="text-base leading-8 text-white/82">{amritaDescription}</p>
            </div>
            <div className="border-t border-white/10 pt-6">
              <p className="text-xs uppercase tracking-[0.28em] text-cyan-100/70">
                Included Membership Benefits
              </p>
              <ul className="mt-4 grid gap-3 text-sm leading-6 text-slate-200">
                {amritaMembershipBenefits.map((benefit) => (
                  <li className="flex items-center gap-3" key={benefit}>
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-200/15 text-cyan-100">
                      ✓
                    </span>
                    <span>{benefit}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </SectionLayout>
  )
}

function AmritaComingSoonSection({ onUpgrade }: { onUpgrade: () => void }) {
  return (
    <ExperienceSection
      bodyPrimary="RAYD8 Amrita is the flagship membership for the complete RAYD8 ecosystem: 500 monthly hours across Expansion, Premium, and REGEN, plus RAYD8 Prime, unlimited HAMSA, and unlimited AMRITA access."
      bodySecondary="Upgrade to unlock the AMRITA main menu and the highest available membership tier."
      ctaLabel="Start Amrita Membership"
      ctaTone="active"
      id="amrita"
      imageAlt="RAYD8 Amrita main menu preview"
      imageSrc={AMRITA_CARD_IMAGE}
      onClick={onUpgrade}
      showcaseSubtitle="RAYD8 AMRITA"
      showcaseTitle="Complete Ecosystem Access"
      tags={['500 Monthly Hours', 'RAYD8 Prime', 'Unlimited HAMSA', 'Unlimited AMRITA']}
      title="RAYD8 Amrita"
      tone="amrita"
    />
  )
}

function MemberAccountCluster({
  effectivePlan,
  user,
}: {
  effectivePlan: PlaybackPlan
  user: ReturnType<typeof useAuthReadiness>['authUser']
}) {
  const planLabel = user?.plan === 'amrita'
    ? 'AMRITA'
    : effectivePlan === 'free'
      ? 'FREE TRIAL'
      : effectivePlan.toUpperCase()

  return (
    <div className="absolute right-[calc(1rem+env(safe-area-inset-right))] top-[calc(1rem+env(safe-area-inset-top))] z-30 flex items-center gap-3 pointer-events-auto sm:right-[calc(1.5rem+env(safe-area-inset-right))] sm:top-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="hidden rounded-[1.4rem] bg-[rgba(5,7,12,0.42)] px-4 py-3 text-right shadow-[0_10px_36px_rgba(0,0,0,0.16)] backdrop-blur-2xl sm:block">
        <p className="text-[10px] uppercase tracking-[0.32em] text-emerald-200/60">RAYD8® USER ACCOUNT</p>
        <p className="mt-2 text-sm font-medium text-white">{user?.email ?? 'Checking your session...'}</p>
        <p className="text-[10px] uppercase tracking-[0.24em] text-slate-400">
          {planLabel} {user?.role === 'admin' ? '• admin' : ''}
        </p>
      </div>

      {user?.role === 'admin' ? (
        <Link
          className="hidden rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm font-medium text-white shadow-[0_10px_36px_rgba(0,0,0,0.16)] backdrop-blur-xl transition hover:bg-emerald-300/20 md:inline-flex"
          to="/admin"
        >
          Admin console
        </Link>
      ) : null}

      {clerkEnabled ? (
        <div className="flex items-center gap-2">
          <Show when="signed-in">
            <div className="rounded-full bg-[rgba(5,7,12,0.42)] p-1 shadow-[0_8px_30px_rgba(0,0,0,0.16)] backdrop-blur-2xl">
              <UserButton />
            </div>
          </Show>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button
                className="rounded-2xl border border-emerald-300/20 bg-emerald-300/10 px-4 py-2 text-sm font-medium text-white shadow-[0_10px_36px_rgba(0,0,0,0.16)] backdrop-blur-xl transition hover:bg-emerald-300/20"
                type="button"
              >
                Sign in
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button
                className="rounded-2xl border border-white/12 bg-white/[0.06] px-4 py-2 text-sm font-medium text-white shadow-[0_10px_36px_rgba(0,0,0,0.16)] backdrop-blur-xl transition hover:bg-white/10"
                type="button"
              >
                Sign up
              </button>
            </SignUpButton>
          </Show>
        </div>
      ) : (
        <div className="rounded-2xl border border-amber-300/20 bg-amber-300/10 px-4 py-2 text-xs uppercase tracking-[0.24em] text-amber-100">
          Demo mode
        </div>
      )}
    </div>
  )
}

function AdminAccessModeBadge({ label }: { label: string }) {
  return (
    <div className="pointer-events-none absolute left-[calc(1rem+env(safe-area-inset-left))] top-[calc(1rem+env(safe-area-inset-top))] z-30 sm:left-[calc(1.5rem+env(safe-area-inset-left))] sm:top-[calc(1.5rem+env(safe-area-inset-top))]">
      <div className="rounded-full border border-emerald-200/20 bg-emerald-300/[0.08] px-4 py-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-emerald-100/80 shadow-[0_10px_36px_rgba(0,0,0,0.16)] backdrop-blur-2xl">
        {label}
      </div>
    </div>
  )
}

function RestrictionUpgradeActions({
  actions,
  onSelect,
}: {
  actions: UpgradeAction[]
  onSelect: (targetPath: string) => void
}) {
  return (
    <>
      {actions.map((action) => (
        <button
          autoFocus={action.targetPath.includes('plan=regen')}
          className="rounded-2xl bg-emerald-300/20 px-4 py-3 text-sm font-medium text-white transition hover:bg-emerald-300/30"
          key={action.targetPath}
          onClick={() => onSelect(action.targetPath)}
          type="button"
        >
          {action.label}
        </button>
      ))}
    </>
  )
}

function ExpansionSection({
  access,
  adminAccessMode,
  ctaLabel,
  disabled = false,
  onClick,
  prompt,
}: {
  access: ExperienceAccessSummary | null
  adminAccessMode: boolean
  ctaLabel: string
  disabled?: boolean
  onClick: () => Promise<void>
  prompt: string | null
}) {
  const sectionNote = prompt
    ? prompt
    : adminAccessMode
      ? 'Admin unrestricted access: no subscription, entitlement, or hour limits.'
    : access?.limitSeconds
      ? 'Free Trial members can explore Expansion for up to 33 hours during the one-time trial.'
      : null

  return (
    <ExperienceSection
      bodyPrimary="RAYD8®: Expansion works with Scalar waves & negative ion frequencies to generate relaxation and cellular charge."
      bodySecondary="Light version of RAYD8® technology. Long term usage encourages aligning to deeper brainwave states: alpha, theta, and delta frequencies."
      ctaLabel={ctaLabel}
      ctaTone={access?.allowed ?? true ? 'active' : 'secondary'}
      disabled={disabled}
      id="expansion"
      imageAlt="RAYD8® Expansion display"
      imageSrc="/rayd8-expansion.png"
      onClick={() => void onClick()}
      sectionNote={sectionNote}
      sectionNoteTone={prompt ? 'warning' : 'muted'}
      showcaseSubtitle="Illuminated resonance field"
      showcaseTitle="Expansion Display"
      tags={['Light Version', 'Shared Audio', 'Fullscreen']}
      title="RAYD8® Expansion"
      tone="expansion"
    />
  )
}

function PremiumSection({
  access,
  adminAccessMode,
  ctaLabel,
  effectivePlan,
  isChecking,
  onClick,
  prompt,
  trialAvailable,
}: {
  access: ExperienceAccessSummary | null
  adminAccessMode: boolean
  ctaLabel: string
  effectivePlan: PlaybackPlan
  isChecking: boolean
  onClick: () => Promise<void>
  prompt: string | null
  trialAvailable: boolean
}) {
  const sectionNote = prompt
    ? prompt
    : adminAccessMode
      ? 'Admin unrestricted access: no subscription, entitlement, or hour limits.'
    : effectivePlan === 'free'
      ? 'Free Trial members can sample Premium for one hour during the one-time trial.'
      : null

  return (
    <ExperienceSection
      bodyPrimary="RAYD8®: Premium utilizes scalar waves, 15-color ray rejuvenating frequencies, negative ion rejuvenation, schumann resonance, prana rejuvenation."
      bodySecondary="Long term usage of RAYD8®: Premium encourages deeper sleep states, purifying environmental energies, cellular rejuvenation & aligning to deeper brainwave states: alpha, theta, and delta frequencies."
      ctaLabel={ctaLabel}
      ctaTone={adminAccessMode || access?.allowed || trialAvailable ? 'active' : 'secondary'}
      disabled={isChecking}
      id="premium"
      imageAlt="RAYD8® Premium display"
      imageSrc="/rayd8-premium.png"
      onClick={() => void onClick()}
      sectionNote={sectionNote}
      sectionNoteTone={prompt ? 'warning' : 'muted'}
      showcaseSubtitle="Richer tonal depth"
      showcaseTitle="Premium Display"
      tags={['15-Color-Array', 'Shared Audio', 'Fullscreen']}
      title="RAYD8® Premium"
      tone="premium"
    />
  )
}

function RegenSection({
  access,
  adminAccessMode,
  ctaLabel,
  effectivePlan,
  isChecking,
  onClick,
  prompt,
  trialAvailable,
}: {
  access: ExperienceAccessSummary | null
  adminAccessMode: boolean
  ctaLabel: string
  effectivePlan: PlaybackPlan
  isChecking: boolean
  onClick: () => Promise<void>
  prompt: string | null
  trialAvailable: boolean
}) {
  const sectionNote = prompt
    ? prompt
    : adminAccessMode
      ? 'Admin unrestricted access: no subscription, entitlement, or hour limits.'
    : effectivePlan === 'free'
      ? 'Free Trial members can sample REGEN for one hour during the one-time trial.'
      : null

  return (
    <ExperienceSection
      bodyPrimary="RAYD8®: REGEN utilizes scalar waves, 15-color ray rejuvenating frequencies, blood circulation improvement, alkaline improvement, benefic astrological balancing, full body optimization."
      bodySecondary="Long term usage of RAYD8®: REGEN operates best with a double-screen mirroring setup for greater amplification. Also improves blood circulation, cellular rejuvenation, releasing stagnancy from cells, purifying environmental energies, removes stagnant bodily blockages, aligns deeper brainwave states."
      ctaLabel={ctaLabel}
      ctaTone={adminAccessMode || access?.allowed || trialAvailable ? 'active' : 'secondary'}
      disabled={isChecking}
      id="regen"
      imageAlt="RAYD8® REGEN display"
      imageSrc="/rayd8-regen.png"
      onClick={() => void onClick()}
      sectionNote={sectionNote}
      sectionNoteTone={prompt ? 'warning' : 'muted'}
      showcaseSubtitle="Focused green spectral field"
      showcaseTitle="REGEN Display"
      tags={['Full Spectrum Array', 'Shared Audio', 'Fullscreen']}
      title="RAYD8® REGEN"
      tone="regen"
    />
  )
}

function ExperienceSection({
  bodyPrimary,
  bodySecondary = '',
  ctaLabel,
  ctaTone,
  disabled = false,
  id,
  imageAlt,
  imageSrc,
  onClick,
  sectionNote,
  sectionNoteTone = 'muted',
  showcaseSubtitle,
  showcaseTitle,
  tags,
  title,
  tone,
}: {
  bodyPrimary: string
  bodySecondary?: string
  ctaLabel: string
  ctaTone: 'active' | 'disabled' | 'secondary'
  disabled?: boolean
  id: string
  imageAlt?: string
  imageSrc?: string
  onClick: () => void
  sectionNote?: string | null
  sectionNoteTone?: 'muted' | 'warning'
  showcaseSubtitle: string
  showcaseTitle: string
  tags: string[]
  title: string
  tone: SectionTone
}) {
  return (
    <SectionLayout
      background={<SectionBackground tone={tone} />}
      id={id}
    >
      <div className="max-w-7xl mx-auto w-full px-6 sm:px-8 lg:px-12">
        <div className="mb-10 flex items-center justify-between gap-6">
          <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl xl:text-[3.5rem]">
            {title}
          </h1>
          <SectionCtaButton
            disabled={disabled}
            label={ctaLabel}
            onClick={onClick}
            tone={ctaTone}
          />
        </div>

        <div className="grid w-full items-center gap-10 lg:grid-cols-[minmax(0,720px)_minmax(0,520px)] lg:gap-16">
          <ExperienceShowcase
            imageAlt={imageAlt}
            imageSrc={imageSrc}
            subtitle={showcaseSubtitle}
            title={showcaseTitle}
            tone={tone}
          />
          <ExperienceBody
            primary={bodyPrimary}
            secondary={bodySecondary}
            tags={tags}
            tone={sectionNoteTone}
            note={sectionNote}
          />
        </div>
      </div>
    </SectionLayout>
  )
}

function SectionCtaButton({
  disabled = false,
  label,
  onClick,
  tone,
}: {
  disabled?: boolean
  label: string
  onClick: () => void
  tone: 'active' | 'disabled' | 'secondary'
}) {
  const toneClasses =
    tone === 'disabled'
      ? 'bg-white/10 text-white/50 cursor-not-allowed'
      : tone === 'secondary'
        ? 'bg-white/10 text-white hover:bg-white/16 hover:shadow-[0_0_24px_rgba(255,255,255,0.08)]'
        : 'bg-emerald-500/90 text-white hover:bg-emerald-400 hover:shadow-[0_0_28px_rgba(16,185,129,0.28)]'

  return (
    <button
      className={[
        'shrink-0 rounded-full px-6 py-3 text-sm font-medium transition-all duration-300',
        disabled && tone !== 'disabled' ? 'cursor-wait opacity-70' : '',
        toneClasses,
      ].join(' ')}
      disabled={disabled || tone === 'disabled'}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  )
}

function ExperienceBody({
  note,
  primary,
  secondary = '',
  tags,
  tone,
}: {
  note?: string | null
  primary: string
  secondary?: string
  tags: string[]
  tone: 'muted' | 'warning'
}) {
  const hasSecondary = secondary.trim().length > 0

  return (
    <div className="flex max-w-[520px] flex-col gap-8">
      <div className="flex flex-wrap gap-2">
        {tags.map((tag) => (
          <FeatureTag key={tag}>{tag}</FeatureTag>
        ))}
      </div>

      <div className="border-t border-white/10 pt-6">
        <p className="text-base leading-8 text-white/82">{primary}</p>
      </div>

      {hasSecondary || note ? (
        <div className="border-t border-white/10 pt-6">
          {hasSecondary ? (
            <p className="text-base leading-8 text-white/72">{secondary}</p>
          ) : null}
          {note ? (
            <p
              className={[
                hasSecondary ? 'mt-4' : '',
                'text-sm leading-6',
                tone === 'warning' ? 'text-amber-100' : 'text-white/58',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {note}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function SectionLayout({
  background,
  children,
  id,
}: {
  background: ReactNode
  children: ReactNode
  id: string
}) {
  return (
    <section
      className="relative min-h-screen overflow-hidden transition-opacity duration-500 [contain-intrinsic-size:auto_920px] [content-visibility:auto]"
      id={id}
    >
      <div className="absolute inset-0">{background}</div>
      <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/22 to-black/38" />
      <div className="absolute inset-0 bg-gradient-to-b from-black/14 via-transparent to-black/42" />
      <div className="relative z-10 flex min-h-screen items-center pb-[calc(5rem+env(safe-area-inset-bottom))] pt-[calc(7rem+env(safe-area-inset-top))] lg:pt-[calc(8rem+env(safe-area-inset-top))]">
        {children}
      </div>
    </section>
  )
}

function SectionBackground({ tone }: { tone: SectionTone }) {
  const toneClasses: Record<SectionTone, string> = {
    amrita:
      'bg-[radial-gradient(circle_at_18%_24%,rgba(34,211,238,0.22),transparent_26%),radial-gradient(circle_at_74%_20%,rgba(168,85,247,0.26),transparent_28%),radial-gradient(circle_at_62%_72%,rgba(16,185,129,0.18),transparent_30%),linear-gradient(180deg,#02040a_0%,#090d1b_48%,#05070d_100%)]',
    prime:
      'bg-[radial-gradient(circle_at_22%_20%,rgba(251,191,36,0.22),transparent_28%),radial-gradient(circle_at_74%_28%,rgba(99,102,241,0.28),transparent_30%),linear-gradient(180deg,#07060c_0%,#120c18_52%,#07060d_100%)]',
    expansion:
      'bg-[radial-gradient(circle_at_72%_22%,rgba(59,130,246,0.34),transparent_26%),radial-gradient(circle_at_18%_78%,rgba(14,165,233,0.18),transparent_34%),linear-gradient(180deg,#03060b_0%,#09101a_100%)]',
    hamsa:
      'bg-[radial-gradient(circle_at_70%_18%,rgba(217,70,239,0.3),transparent_28%),radial-gradient(circle_at_22%_76%,rgba(16,185,129,0.2),transparent_34%),radial-gradient(circle_at_48%_52%,rgba(132,204,22,0.14),transparent_34%),linear-gradient(180deg,#020403_0%,#090712_100%)]',
    premium:
      'bg-[radial-gradient(circle_at_70%_20%,rgba(124,58,237,0.38),transparent_26%),radial-gradient(circle_at_24%_78%,rgba(168,85,247,0.22),transparent_36%),linear-gradient(180deg,#03040a_0%,#11081b_100%)]',
    regen:
      'bg-[radial-gradient(circle_at_72%_22%,rgba(34,197,94,0.36),transparent_26%),radial-gradient(circle_at_22%_78%,rgba(16,185,129,0.2),transparent_36%),linear-gradient(180deg,#020604_0%,#07120b_100%)]',
  }

  return (
    <div className="absolute inset-0">
      <div className={`absolute inset-0 ${toneClasses[tone]}`} />
      <div className="absolute -right-20 top-[18%] h-80 w-80 rounded-full bg-white/10 blur-[150px]" />
      <div className="absolute left-[8%] top-[62%] h-64 w-64 rounded-full bg-white/6 blur-[150px]" />
      <div className="absolute bottom-0 left-0 h-40 w-full bg-gradient-to-t from-black/30 to-transparent" />
    </div>
  )
}

function ExperienceShowcase({
  imageAlt,
  imageSrc,
  subtitle,
  title,
  tone,
}: {
  imageAlt?: string
  imageSrc?: string
  subtitle: string
  title: string
  tone: Exclude<SectionTone, never>
}) {
  const toneGlowClasses: Record<SectionTone, string> = {
    amrita:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(129,140,248,0.42),transparent_62%)] after:border-cyan-200/30',
    prime:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(251,191,36,0.36),transparent_62%)] after:border-amber-100/30',
    expansion:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(96,165,250,0.54),transparent_62%)] after:border-sky-200/35',
    hamsa:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(217,70,239,0.42),transparent_62%)] after:border-fuchsia-200/35',
    premium:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(168,85,247,0.5),transparent_62%)] after:border-violet-200/35',
    regen:
      'before:bg-[radial-gradient(circle_at_50%_50%,rgba(74,222,128,0.5),transparent_62%)] after:border-emerald-200/35',
  }

  return (
    <div className="relative w-full max-w-[720px]">
      <div
        className={[
          'relative aspect-video overflow-hidden rounded-2xl bg-black/16 shadow-[0_0_40px_rgba(0,0,0,0.6)] ring-1 ring-white/10',
          'before:pointer-events-none before:absolute before:-inset-10 before:opacity-100 before:blur-3xl',
          'after:pointer-events-none after:absolute after:inset-[1px] after:rounded-[15px] after:border',
          toneGlowClasses[tone],
        ].join(' ')}
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/8 via-transparent to-white/5" />
        {imageSrc ? (
          <img
            alt={imageAlt ?? title}
            className="relative z-10 h-full w-full object-cover"
            src={imageSrc}
          />
        ) : tone === 'amrita' ? (
          <div className="relative z-10 flex h-full w-full items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_30%_25%,rgba(34,211,238,0.18),transparent_22%),radial-gradient(circle_at_72%_28%,rgba(168,85,247,0.22),transparent_26%),radial-gradient(circle_at_50%_78%,rgba(16,185,129,0.18),transparent_28%),linear-gradient(135deg,rgba(6,10,20,0.96),rgba(10,20,36,0.92))]">
            <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.04),transparent)] opacity-80" />
            <div className="absolute left-[12%] top-[20%] h-28 w-28 rounded-full bg-cyan-300/15 blur-3xl" />
            <div className="absolute right-[10%] top-[18%] h-32 w-32 rounded-full bg-violet-300/18 blur-3xl" />
            <div className="absolute bottom-[14%] left-[30%] h-24 w-36 rounded-full bg-emerald-300/14 blur-3xl" />
            <div className="relative z-10 rounded-[1.6rem] border border-white/12 bg-white/[0.04] px-8 py-10 text-center shadow-[0_18px_60px_rgba(0,0,0,0.24)] backdrop-blur-xl">
              <p className="text-[11px] uppercase tracking-[0.34em] text-cyan-100/65">Coming late May 2026</p>
              <p className="mt-5 text-3xl font-semibold tracking-[0.24em] text-white sm:text-4xl">
                RAYD8 AMRITA
              </p>
            </div>
          </div>
        ) : (
          <div className="relative z-10 h-full w-full bg-gradient-to-br from-white/10 via-transparent to-white/5">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_22%_22%,rgba(255,255,255,0.16),transparent_18%),radial-gradient(circle_at_72%_38%,rgba(255,255,255,0.08),transparent_26%)]" />
            <div className="absolute left-[8%] top-[18%] h-24 w-48 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute bottom-[14%] right-[10%] h-28 w-56 rounded-full bg-white/8 blur-3xl" />
            <div className="absolute inset-x-[14%] bottom-[16%] h-px bg-white/20" />
            <div className="absolute inset-x-[18%] top-[34%] h-px bg-white/10" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/26 via-transparent to-transparent" />
        <div className="absolute left-5 top-5 z-20 text-[10px] uppercase tracking-[0.32em] text-white/58">
          {title}
        </div>
        <div className="absolute bottom-5 left-5 z-20 max-w-[14rem] text-sm text-white/82">
          {subtitle}
        </div>
      </div>
    </div>
  )
}

function FeatureTag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex rounded-full bg-white/8 px-3 py-1 text-[11px] uppercase tracking-[0.22em] text-white/70 backdrop-blur-sm">
      {children}
    </span>
  )
}

function DashboardUsageSummary({
  access,
  plan,
}: {
  access: UsageResponse['access']
  plan: UsageResponse['plan']
}) {
  return (
    <div className="rounded-[1.75rem] border border-white/10 bg-[rgba(5,7,12,0.68)] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.22)] backdrop-blur-2xl sm:p-5">
      <p className="text-[10px] uppercase tracking-[0.32em] text-emerald-200/60">Usage Summary</p>
      {plan === 'free' ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(['expansion', 'premium', 'regen'] as const).map((experience) => {
            const summary = access[experience]

            return (
              <div
                className="rounded-[1.2rem] border border-white/8 bg-white/[0.03] px-4 py-3"
                key={experience}
              >
                <p className="text-[11px] uppercase tracking-[0.28em] text-white/55">
                  {experience === 'regen' ? 'REGEN' : experience}
                </p>
                <p className="mt-2 text-lg font-semibold text-white">
                  {formatRuntimeClock(summary.usedSeconds)} / {formatRuntimeLimit(summary.limitSeconds)}
                </p>
                <p className="mt-1 text-xs text-white/55">{formatUsagePercent(summary.usagePercent)}</p>
                <p className="mt-1 text-xs text-white/55">
                  {summary.isBlocked
                    ? 'Preview used'
                    : `${formatRuntimeClock(summary.remainingSeconds)} remaining`}
                </p>
              </div>
            )
          })}
        </div>
      ) : plan === 'regen' ? (
        <div className="mt-4 rounded-[1.2rem] border border-emerald-300/10 bg-emerald-300/[0.04] px-4 py-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.28em] text-emerald-100/65">
                REGEN Monthly Pool
              </p>
              <p className="mt-2 text-lg font-semibold text-white">
                {formatRuntimeClock(access.regen.usedSeconds)} / {formatRuntimeLimit(access.regen.limitSeconds)}
              </p>
            </div>
            <p className="text-sm text-white/60">
              {access.regen.isBlocked
                ? 'Monthly limit reached'
                : `${formatRuntimeClock(access.regen.remainingSeconds)} remaining this cycle`}
            </p>
          </div>
          <p className="mt-3 text-xs text-emerald-100/65">{formatUsagePercent(access.regen.usagePercent)}</p>
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,rgba(52,211,153,0.85),rgba(16,185,129,1))]"
              style={{ width: `${Math.min(100, access.regen.usagePercent ?? 0)}%` }}
            />
          </div>
        </div>
      ) : plan === 'amrita' ? (
        <div className="mt-4 rounded-[1.4rem] border border-cyan-200/15 bg-cyan-200/[0.05] px-4 py-5 shadow-[0_18px_55px_rgba(8,145,178,0.12)] sm:px-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] uppercase tracking-[0.28em] text-cyan-100/70">
                AMRITA Monthly Pool
              </p>
              <p className="mt-3 text-2xl font-semibold text-white sm:text-3xl">
                {formatWholeHours(access.regen.usedSeconds)} / {formatWholeHours(access.regen.limitSeconds)} Hours
              </p>
              <p className="mt-2 text-xs text-cyan-100/60">2x REGEN monthly allowance</p>
            </div>
            <p className="text-sm text-white/62">
              {access.regen.isBlocked
                ? 'Monthly limit reached'
                : `${formatRuntimeClock(access.regen.remainingSeconds)} remaining this cycle`}
            </p>
          </div>
          <p className="mt-4 text-xs text-cyan-100/70">{formatUsagePercent(access.regen.usagePercent)}</p>
          <div className="mt-4 h-4 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,rgba(103,232,249,0.9),rgba(196,181,253,0.92),rgba(34,211,238,1))]"
              style={{ width: `${Math.min(100, access.regen.usagePercent ?? 0)}%` }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
