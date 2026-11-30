import {
  type AnyPgColumn,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

export const planEnum = pgEnum('plan', ['free', 'premium', 'regen', 'amrita'])
export const roleEnum = pgEnum('role', ['member', 'admin'])
export const planTypeEnum = pgEnum('plan_type', ['single', 'multi'])
export const experienceEnum = pgEnum('experience', ['expansion', 'premium', 'regen'])
export const usagePeriodTypeEnum = pgEnum('usage_period_type', ['lifetime', 'billing_cycle'])
export const amplifierModeEnum = pgEnum('amplifier_mode', ['off', '5x', '10x', '20x'])
export const speedModeEnum = pgEnum('speed_mode', [
  'standard',
  'fast',
  'superFast',
  'slow',
  'superSlow',
])
export const notificationRecipientTypeEnum = pgEnum('notification_recipient_type', ['user', 'admin'])
export const notificationStatusEnum = pgEnum('notification_status', [
  'pending',
  'sent',
  'failed',
  'skipped_duplicate',
  'dry_run',
])
export const seoRouteTypeEnum = pgEnum('seo_route_type', ['landing', 'conversion', 'support'])
export const seoActionTypeEnum = pgEnum('seo_action_type', ['apply', 'rollback'])
export const seoReportStatusEnum = pgEnum('seo_report_status', ['pending', 'complete', 'failed'])
export const cancellationReasonEnum = pgEnum('cancellation_reason', [
  'too_expensive',
  'not_using_enough',
  'technical_issues',
  'didnt_see_results',
  'found_alternative',
  'other',
])
export const affiliateCommissionStatusEnum = pgEnum('affiliate_commission_status', [
  'pending',
  'approved',
  'paid',
])
export const affiliateTrackingResultEnum = pgEnum('affiliate_tracking_result', [
  'success',
  'warning',
  'error',
])
export const promoCodeDiscountTypeEnum = pgEnum('promo_code_discount_type', ['percent', 'amount'])
export const promoCodeDurationEnum = pgEnum('promo_code_duration', ['once', 'repeating', 'forever'])
export const promoCodeAppliesToPlanEnum = pgEnum('promo_code_applies_to_plan', [
  'regen',
  'amrita',
  'all',
])
export const promoCodeSyncStatusEnum = pgEnum('promo_code_sync_status', [
  'synced',
  'pending',
  'error',
  'inactive',
  'missing',
  'mismatch',
])

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    email: text('email').notNull(),
    normalizedEmail: text('normalized_email').notNull(),
    stripeCustomerId: text('stripe_customer_id'),
    referralCode: text('referral_code').notNull(),
    referredByUserId: text('referred_by_user_id').references((): AnyPgColumn => users.id),
    billingConflictReviewRequired: boolean('billing_conflict_review_required').notNull().default(false),
    role: roleEnum('role').notNull().default('member'),
    plan: planEnum('plan').notNull().default('free'),
    trialStartedAt: timestamp('trial_started_at', { withTimezone: true }),
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    trialHoursUsed: doublePrecision('trial_hours_used').notNull().default(0),
    trialNotificationsSent: jsonb('trial_notifications_sent').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_idx').on(table.email),
    uniqueIndex('users_normalized_email_idx').on(table.normalizedEmail),
    uniqueIndex('users_stripe_customer_idx').on(table.stripeCustomerId),
    uniqueIndex('users_referral_code_idx').on(table.referralCode),
    index('users_referred_by_user_id_idx').on(table.referredByUserId),
    index('users_billing_conflict_review_idx').on(table.billingConflictReviewRequired),
  ],
)

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    stripeCustomerId: text('stripe_customer_id').notNull(),
    stripeSubscriptionId: text('stripe_subscription_id').notNull(),
    status: text('status').notNull(),
    plan: planEnum('plan').notNull(),
    planType: planTypeEnum('plan_type').notNull().default('single'),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    currentPeriodStart: timestamp('current_period_start', { withTimezone: true }),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    pendingDowngradePlan: planEnum('pending_downgrade_plan'),
    pastDueStartedAt: timestamp('past_due_started_at', { withTimezone: true }),
    discountPercentOff: integer('discount_percent_off'),
    pauseStartedAt: timestamp('pause_started_at', { withTimezone: true }),
    pauseResumesAt: timestamp('pause_resumes_at', { withTimezone: true }),
    statusChangedAt: timestamp('status_changed_at', { withTimezone: true }),
    stripeEventCreatedAt: timestamp('stripe_event_created_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('subscriptions_customer_idx').on(table.stripeCustomerId),
    uniqueIndex('subscriptions_subscription_idx').on(table.stripeSubscriptionId),
  ],
)

export const subscriptionCancellationFeedback = pgTable(
  'subscription_cancellation_feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    stripeSubscriptionId: text('stripe_subscription_id')
      .notNull()
      .references(() => subscriptions.stripeSubscriptionId),
    reasons: jsonb('reasons')
      .$type<Array<'too_expensive' | 'not_using_enough' | 'technical_issues' | 'didnt_see_results' | 'found_alternative' | 'other'>>()
      .notNull()
      .default([]),
    customMessage: text('custom_message'),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('subscription_cancellation_feedback_user_idx').on(table.userId),
    index('subscription_cancellation_feedback_subscription_idx').on(table.stripeSubscriptionId),
  ],
)

export const userSettings = pgTable(
  'user_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    amplifierMode: amplifierModeEnum('amplifier_mode').notNull().default('off'),
    blueLightEnabled: boolean('blue_light_enabled').notNull().default(false),
    circadianEnabled: boolean('circadian_enabled').notNull().default(false),
    hasSeenRayd8GuideAt: timestamp('has_seen_rayd8_guide_at', { withTimezone: true }),
    lastSpeedMode: speedModeEnum('last_speed_mode').notNull().default('standard'),
  },
  (table) => [uniqueIndex('user_settings_user_idx').on(table.userId)],
)

export const stripeEvents = pgTable(
  'stripe_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stripeEventId: text('stripe_event_id').notNull(),
    type: text('type').notNull(),
    status: text('status').notNull().default('completed'),
    attempts: integer('attempts').notNull().default(0),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    failedAt: timestamp('failed_at', { withTimezone: true }),
    lastError: text('last_error'),
    stripeCreatedAt: timestamp('stripe_created_at', { withTimezone: true }),
    processedAt: timestamp('processed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('stripe_events_event_id_idx').on(table.stripeEventId)],
)

export const referralSessions = pgTable(
  'referral_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    referralCode: text('referral_code').notNull(),
    ip: text('ip'),
    userAgent: text('user_agent'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('referral_sessions_referral_code_idx').on(table.referralCode),
    index('referral_sessions_created_at_idx').on(table.createdAt),
  ],
)

export const affiliateCommissions = pgTable(
  'affiliate_commissions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    affiliateUserId: text('affiliate_user_id')
      .notNull()
      .references(() => users.id),
    referredUserId: text('referred_user_id')
      .notNull()
      .references(() => users.id),
    stripeCustomerId: text('stripe_customer_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    amountUsd: integer('amount_usd').notNull().default(600),
    status: affiliateCommissionStatusEnum('status').notNull().default('pending'),
    source: text('source').notNull().default('stripe_invoice'),
    eventId: text('event_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('affiliate_commissions_subscription_idx').on(table.stripeSubscriptionId),
    uniqueIndex('affiliate_commissions_affiliate_referred_idx').on(
      table.affiliateUserId,
      table.referredUserId,
    ),
    index('affiliate_commissions_affiliate_user_idx').on(table.affiliateUserId),
    index('affiliate_commissions_referred_user_idx').on(table.referredUserId),
    index('affiliate_commissions_status_idx').on(table.status),
    index('affiliate_commissions_created_at_idx').on(table.createdAt),
  ],
)

export const affiliateTrackingEvents = pgTable(
  'affiliate_tracking_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    eventType: text('event_type').notNull(),
    result: affiliateTrackingResultEnum('result').notNull().default('success'),
    referralCode: text('referral_code'),
    affiliateUserId: text('affiliate_user_id').references(() => users.id),
    referredUserId: text('referred_user_id').references(() => users.id),
    stripeCustomerId: text('stripe_customer_id'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    stripeInvoiceId: text('stripe_invoice_id'),
    stripeEventId: text('stripe_event_id'),
    hasReferralMetadata: boolean('has_referral_metadata'),
    commissionCreated: boolean('commission_created'),
    message: text('message').notNull().default(''),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('affiliate_tracking_events_type_idx').on(table.eventType),
    index('affiliate_tracking_events_result_idx').on(table.result),
    index('affiliate_tracking_events_created_at_idx').on(table.createdAt),
    index('affiliate_tracking_events_subscription_idx').on(table.stripeSubscriptionId),
    index('affiliate_tracking_events_referral_code_idx').on(table.referralCode),
  ],
)

export const stripeCheckoutSessions = pgTable(
  'stripe_checkout_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    stripeSessionId: text('stripe_session_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('stripe_checkout_sessions_session_id_idx').on(table.stripeSessionId)],
)

export const billingCheckoutAttempts = pgTable(
  'billing_checkout_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    action: text('action').notNull(),
    targetPlan: planEnum('target_plan').notNull(),
    status: text('status').notNull().default('pending'),
    stripeSessionId: text('stripe_session_id'),
    idempotencyKey: text('idempotency_key').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('billing_checkout_attempts_idempotency_idx').on(table.idempotencyKey),
    index('billing_checkout_attempts_user_status_idx').on(table.userId, table.status),
    index('billing_checkout_attempts_stripe_session_idx').on(table.stripeSessionId),
  ],
)

export const rayd8PromoCodes = pgTable(
  'rayd8_promo_codes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    discountType: promoCodeDiscountTypeEnum('discount_type').notNull(),
    percentOff: integer('percent_off'),
    amountOff: integer('amount_off'),
    currency: text('currency').notNull().default('usd'),
    duration: promoCodeDurationEnum('duration').notNull(),
    durationInMonths: integer('duration_in_months'),
    maxRedemptions: integer('max_redemptions'),
    timesRedeemed: integer('times_redeemed').notNull().default(0),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    isActive: boolean('is_active').notNull().default(true),
    appliesToPlan: promoCodeAppliesToPlanEnum('applies_to_plan').notNull().default('regen'),
    stripeCouponId: text('stripe_coupon_id'),
    stripePromotionCodeId: text('stripe_promotion_code_id'),
    stripeEnvironment: text('stripe_environment').notNull().default('unknown'),
    stripeSyncStatus: promoCodeSyncStatusEnum('stripe_sync_status').notNull().default('pending'),
    stripeSyncError: text('stripe_sync_error'),
    createdByAdminId: text('created_by_admin_id').references(() => users.id),
    affiliateId: text('affiliate_id'),
    campaignId: text('campaign_id'),
    referralSource: text('referral_source'),
    commissionEligible: boolean('commission_eligible'),
    commissionStatus: text('commission_status'),
    payoutBatchId: text('payout_batch_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('rayd8_promo_codes_code_idx').on(table.code),
    uniqueIndex('rayd8_promo_codes_stripe_coupon_idx').on(table.stripeCouponId),
    uniqueIndex('rayd8_promo_codes_stripe_promotion_code_idx').on(table.stripePromotionCodeId),
    index('rayd8_promo_codes_active_idx').on(table.isActive),
    index('rayd8_promo_codes_sync_status_idx').on(table.stripeSyncStatus),
    index('rayd8_promo_codes_applies_to_plan_idx').on(table.appliesToPlan),
    index('rayd8_promo_codes_created_at_idx').on(table.createdAt),
    index('rayd8_promo_codes_expires_at_idx').on(table.expiresAt),
  ],
)

export const rayd8PromoCodeRedemptions = pgTable(
  'rayd8_promo_code_redemptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    promoCodeId: uuid('promo_code_id').references(() => rayd8PromoCodes.id),
    userId: text('user_id').references(() => users.id),
    code: text('code').notNull(),
    stripeCouponId: text('stripe_coupon_id'),
    stripePromotionCodeId: text('stripe_promotion_code_id'),
    stripeCheckoutSessionId: text('stripe_checkout_session_id'),
    stripeCustomerId: text('stripe_customer_id'),
    customerEmail: text('customer_email'),
    stripeSubscriptionId: text('stripe_subscription_id'),
    stripeInvoiceId: text('stripe_invoice_id'),
    amountDiscounted: integer('amount_discounted'),
    currency: text('currency').notNull().default('usd'),
    status: text('status').notNull().default('applied'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('rayd8_promo_redemptions_checkout_idx').on(table.stripeCheckoutSessionId),
    uniqueIndex('rayd8_promo_redemptions_subscription_promo_idx').on(
      table.stripeSubscriptionId,
      table.promoCodeId,
    ),
    index('rayd8_promo_redemptions_promo_code_idx').on(table.promoCodeId),
    index('rayd8_promo_redemptions_user_idx').on(table.userId),
    index('rayd8_promo_redemptions_code_idx').on(table.code),
    index('rayd8_promo_redemptions_subscription_idx').on(table.stripeSubscriptionId),
    index('rayd8_promo_redemptions_created_at_idx').on(table.createdAt),
  ],
)

export const archivedAdminOrders = pgTable(
  'archived_admin_orders',
  {
    stripeSubscriptionId: text('stripe_subscription_id')
      .primaryKey()
      .references(() => subscriptions.stripeSubscriptionId),
    archivedAt: timestamp('archived_at', { withTimezone: true }).notNull().defaultNow(),
    archivedBy: text('archived_by'),
  },
  (table) => [index('archived_admin_orders_archived_at_idx').on(table.archivedAt)],
)

export const usageSessions = pgTable('usage_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  experience: experienceEnum('experience').notNull().default('expansion'),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  lastHeartbeat: timestamp('last_heartbeat', { withTimezone: true }).notNull().defaultNow(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  secondsWatched: integer('seconds_watched').notNull().default(0),
  minutesWatched: integer('minutes_watched').notNull().default(0),
})

export const usagePeriods = pgTable(
  'usage_periods',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    periodType: usagePeriodTypeEnum('period_type').notNull(),
    periodStart: timestamp('period_start', { withTimezone: true }).notNull(),
    periodEnd: timestamp('period_end', { withTimezone: true }).notNull(),
    expansionSeconds: integer('expansion_seconds').notNull().default(0),
    premiumSeconds: integer('premium_seconds').notNull().default(0),
    regenSeconds: integer('regen_seconds').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('usage_periods_user_period_idx').on(table.userId, table.periodType, table.periodStart),
  ],
)

export const userDevices = pgTable(
  'user_devices',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    deviceId: text('device_id').notNull(),
    label: text('label'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex('user_devices_device_id_idx').on(table.deviceId)],
)

export const activeSessions = pgTable('active_sessions', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  deviceId: text('device_id').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  lastHeartbeat: timestamp('last_heartbeat', { withTimezone: true }).notNull().defaultNow(),
})

export const contactMessages = pgTable('contact_messages', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('new'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const notificationSettings = pgTable('notification_settings', {
  id: text('id').primaryKey(),
  enabledEvents: jsonb('enabled_events')
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  adminRecipientsOverride: jsonb('admin_recipients_override')
    .$type<string[]>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const notificationsLog = pgTable(
  'notifications_log',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    event: text('event').notNull(),
    entityId: text('entity_id').notNull(),
    userId: text('user_id').references(() => users.id),
    recipient: text('recipient').notNull(),
    type: notificationRecipientTypeEnum('type').notNull(),
    status: notificationStatusEnum('status').notNull().default('pending'),
    error: text('error'),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notifications_log_event_idx').on(table.event),
    index('notifications_log_entity_id_idx').on(table.entityId),
    index('notifications_log_status_idx').on(table.status),
    index('notifications_log_event_entity_recipient_idx').on(
      table.event,
      table.entityId,
      table.recipient,
      table.type,
    ),
  ],
)

export const seoRouteMetadata = pgTable(
  'seo_route_metadata',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    path: text('path').notNull(),
    routeType: seoRouteTypeEnum('route_type').notNull().default('landing'),
    priority: integer('priority').notNull().default(50),
    title: text('title').notNull().default(''),
    description: text('description').notNull().default(''),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    openGraph: jsonb('open_graph')
      .$type<{
        description?: string
        image?: string
        title?: string
        type?: string
        url?: string
      }>()
      .notNull()
      .default({}),
    index: boolean('index').notNull().default(true),
    follow: boolean('follow').notNull().default(true),
    canonicalUrl: text('canonical_url'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('seo_route_metadata_path_idx').on(table.path),
    index('seo_route_metadata_route_type_idx').on(table.routeType),
    index('seo_route_metadata_priority_idx').on(table.priority),
  ],
)

export const seoActions = pgTable(
  'seo_actions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    pageUrl: text('page_url').notNull(),
    actionType: seoActionTypeEnum('action_type').notNull(),
    beforeSnapshot: jsonb('before_snapshot').$type<Record<string, unknown>>().notNull().default({}),
    afterSnapshot: jsonb('after_snapshot').$type<Record<string, unknown>>().notNull().default({}),
    reasoning: text('reasoning').notNull().default(''),
    initiatedBy: text('initiated_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('seo_actions_page_url_idx').on(table.pageUrl),
    index('seo_actions_action_type_idx').on(table.actionType),
    index('seo_actions_created_at_idx').on(table.createdAt),
  ],
)

export const seoReports = pgTable(
  'seo_reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    status: seoReportStatusEnum('status').notNull().default('pending'),
    summary: text('summary').notNull().default(''),
    fullReportJson: jsonb('full_report_json').$type<Record<string, unknown>>().notNull().default({}),
    relatedActionIds: jsonb('related_action_ids').$type<string[]>().notNull().default([]),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('seo_reports_status_idx').on(table.status),
    index('seo_reports_created_at_idx').on(table.createdAt),
  ],
)

export const primeAssumptionSigils = pgTable(
  'prime_assumption_sigils',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicCode: text('public_code').notNull().unique(),
    name: text('name').notNull(),
    domain: text('domain').notNull(),
    category: text('category').notNull(),
    description: text('description').notNull().default(''),
    assumptionStatement: text('assumption_statement').notNull().default(''),
    primaryKeywords: jsonb('primary_keywords').$type<string[]>().notNull().default([]),
    secondaryKeywords: jsonb('secondary_keywords').$type<string[]>().notNull().default([]),
    semanticTags: jsonb('semantic_tags').$type<string[]>().notNull().default([]),
    synonyms: jsonb('synonyms').$type<string[]>().notNull().default([]),
    relatedCodes: jsonb('related_codes').$type<string[]>().notNull().default([]),
    designSpec: jsonb('design_spec').$type<Record<string, unknown>>().notNull().default({}),
    status: text('status').notNull().default('draft'),
    conceptStatus: text('concept_status').notNull().default('draft'),
    publishedVersion: integer('published_version'),
    embedding: jsonb('embedding').$type<number[]>(),
    provenance: jsonb('provenance').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('prime_assumption_sigils_public_code_idx').on(table.publicCode),
    index('prime_assumption_sigils_domain_idx').on(table.domain),
    index('prime_assumption_sigils_status_idx').on(table.status),
  ],
)

export const primeSigilAssets = pgTable(
  'prime_sigil_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sigilId: uuid('sigil_id')
      .notNull()
      .references(() => primeAssumptionSigils.id),
    version: integer('version').notNull(),
    svgHash: text('svg_hash').notNull(),
    svgText: text('svg_text').notNull(),
    storageKey: text('storage_key'),
    pngStorageKey: text('png_storage_key'),
    webpStorageKey: text('webp_storage_key'),
    transparencyReport: jsonb('transparency_report').$type<Record<string, unknown>>().notNull().default({}),
    width: integer('width').notNull().default(1024),
    height: integer('height').notNull().default(1024),
    metrics: jsonb('metrics').$type<Record<string, unknown>>().notNull().default({}),
    reviewStatus: text('review_status').notNull().default('pending'),
    generationSource: text('generation_source').notNull().default('legacy_pilot'),
    design: jsonb('design').$type<Record<string, unknown>>().notNull().default({}),
    codesApplied: boolean('codes_applied').notNull().default(false),
    codesAppliedAt: timestamp('codes_applied_at', { withTimezone: true }),
    codesAppliedBy: text('codes_applied_by'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('prime_sigil_assets_sigil_version_idx').on(table.sigilId, table.version),
  ],
)

export const primeSigilJobs = pgTable(
  'prime_sigil_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    sigilCode: text('sigil_code').notNull(),
    operation: text('operation').notNull(),
    status: text('status').notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    usage: jsonb('usage').$type<Record<string, unknown>>().notNull().default({}),
    mode: text('mode'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('prime_sigil_jobs_status_idx').on(table.status)],
)

export const primeSigilPresets = pgTable(
  'prime_sigil_presets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publicCode: text('public_code').notNull().unique(),
    name: text('name').notNull(),
    description: text('description').notNull().default(''),
    keywords: jsonb('keywords').$type<string[]>().notNull().default([]),
    sigilCodes: jsonb('sigil_codes').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
)

export const primeSigilAuditEvents = pgTable(
  'prime_sigil_audit_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    actorId: text('actor_id'),
    sigilCode: text('sigil_code'),
    action: text('action').notNull(),
    detail: jsonb('detail').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('prime_sigil_audit_events_sigil_code_idx').on(table.sigilCode)],
)

export const primeSessionPrescriptions = pgTable(
  'prime_session_prescriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id),
    name: text('name').notNull(),
    prescription: jsonb('prescription').$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('prime_session_prescriptions_user_idx').on(table.userId)],
)

export const primeUserFaces = pgTable('prime_user_faces', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id),
  avatar: text('avatar').notNull(),
  storageKey: text('storage_key').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
})

export const primeSigilBatches = pgTable('prime_sigil_batches', {
  id: uuid('id').defaultRandom().primaryKey(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  quantity: integer('quantity').notNull(),
  mode: text('mode').notNull(),
  status: text('status').notNull().default('queued'),
  estimatedUnitUsd: doublePrecision('estimated_unit_usd'),
  parentJobId: uuid('parent_job_id'),
  purpose: text('purpose').notNull().default('bulk'),
  quality: text('quality').notNull().default('low'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const primeSigilBatchItems = pgTable('prime_sigil_batch_items', {
  id: uuid('id').defaultRandom().primaryKey(),
  batchId: uuid('batch_id')
    .notNull()
    .references(() => primeSigilBatches.id),
  sigilCode: text('sigil_code').notNull(),
  status: text('status').notNull().default('queued'),
  error: text('error'),
  version: integer('version'),
  transparencyOk: boolean('transparency_ok'),
})

export const seoAudits = pgTable(
  'seo_audits',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    targetScope: text('target_scope').notNull().default('full_site'),
    score: integer('score').notNull().default(0),
    paths: jsonb('paths').$type<string[]>().notNull().default([]),
    issues: jsonb('issues').$type<Record<string, unknown>>().notNull().default({}),
    initiatedBy: text('initiated_by').references(() => users.id),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('seo_audits_created_at_idx').on(table.createdAt),
    index('seo_audits_score_idx').on(table.score),
  ],
)
