type DiscountCoupon = {
  duration_in_months?: number | null
  percent_off?: number | null
}

type DiscountRecord = {
  coupon?: DiscountCoupon | string | null
  end?: number | null
  source?: {
    coupon?: DiscountCoupon | string | null
  } | null
}

function couponPercent(discount: DiscountRecord) {
  const direct = discount.coupon
  if (direct && typeof direct === 'object' && typeof direct.percent_off === 'number') {
    return direct.percent_off
  }

  const sourced = discount.source?.coupon
  if (sourced && typeof sourced === 'object' && typeof sourced.percent_off === 'number') {
    return sourced.percent_off
  }

  return null
}

export function complimentaryThroughIso(subscription: {
  discount?: DiscountRecord | null
  discounts?: Array<DiscountRecord | string> | null
}) {
  const discounts: DiscountRecord[] = []

  if (subscription.discount) {
    discounts.push(subscription.discount)
  }

  for (const entry of subscription.discounts ?? []) {
    if (entry && typeof entry === 'object') {
      discounts.push(entry)
    }
  }

  for (const discount of discounts) {
    if (couponPercent(discount) !== 100 || typeof discount.end !== 'number') {
      continue
    }

    return new Date(discount.end * 1000).toISOString()
  }

  return null
}

export function complimentaryCoversNextRenewal(
  complimentaryThrough: string | null | undefined,
  currentPeriodEnd: string | null | undefined,
) {
  if (!complimentaryThrough || !currentPeriodEnd) {
    return false
  }

  const complimentaryTime = new Date(complimentaryThrough).getTime()
  const periodEndTime = new Date(currentPeriodEnd).getTime()

  if (Number.isNaN(complimentaryTime) || Number.isNaN(periodEndTime)) {
    return false
  }

  return complimentaryTime > periodEndTime + 24 * 60 * 60 * 1000
}
