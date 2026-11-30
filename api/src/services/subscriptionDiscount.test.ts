import { describe, expect, it } from 'vitest'
import { complimentaryCoversNextRenewal, complimentaryThroughIso } from './subscriptionDiscount.js'

describe('complimentary promo duration', () => {
  it('reads a 24-month Master discount end from the legacy Stripe discount', () => {
    const through = complimentaryThroughIso({
      discount: {
        coupon: { duration_in_months: 24, percent_off: 100 },
        end: Date.parse('2028-11-30T20:26:51.000Z') / 1000,
      },
      discounts: ['di_unexpanded'],
    })

    expect(through).toBe('2028-11-30T20:26:51.000Z')
    expect(complimentaryCoversNextRenewal(through, '2026-12-30T20:26:51.000Z')).toBe(true)
  })

  it('reads the newer Stripe discount source and ignores a partial discount', () => {
    expect(
      complimentaryThroughIso({
        discounts: [
          {
            end: Date.parse('2027-05-30T00:00:00.000Z') / 1000,
            source: { coupon: { percent_off: 50 } },
          },
        ],
      }),
    ).toBeNull()
  })

  it('does not treat a one-month complimentary end as covering the following renewal', () => {
    expect(
      complimentaryCoversNextRenewal('2026-12-30T20:26:51.000Z', '2026-12-30T20:26:51.000Z'),
    ).toBe(false)
  })
})
