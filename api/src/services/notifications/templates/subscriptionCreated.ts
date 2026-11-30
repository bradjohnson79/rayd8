import { complimentaryCoversNextRenewal } from '../../subscriptionDiscount.js'
import type { SubscriptionCreatedPayload } from '../notificationEvents.js'
import { formatEmailDate, getRayd8Url, renderInfoCard, renderKeyValueTable, renderParagraph, renderRayd8Email } from './base.js'

export function renderSubscriptionCreatedTemplate(payload: SubscriptionCreatedPayload) {
  const complimentaryThrough = payload.complimentaryThrough ?? null
  const coversLaterRenewals = complimentaryCoversNextRenewal(
    complimentaryThrough,
    payload.currentPeriodEnd,
  )
  const subject = `Your RAYD8 ${payload.plan.toUpperCase()} subscription is active`
  const html = renderRayd8Email({
    eyebrow: 'Subscription Created',
    title: 'Subscription confirmed',
    intro: complimentaryThrough
      ? `Your subscription is active. Complimentary access continues through ${formatEmailDate(complimentaryThrough)}.`
      : 'Your subscription is active and ready for use across the RAYD8 dashboard.',
    sections: [
      renderInfoCard(
        'Subscription details',
        renderKeyValueTable([
          { label: 'Plan', value: payload.plan.toUpperCase() },
          { label: 'Subscription ID', value: payload.subscriptionId },
          { label: 'Billing period start', value: formatEmailDate(payload.currentPeriodStart) },
          { label: 'Next renewal', value: formatEmailDate(payload.currentPeriodEnd) },
          ...(complimentaryThrough
            ? [{ label: 'Complimentary access through', value: formatEmailDate(complimentaryThrough) }]
            : []),
        ]),
      ),
      ...(coversLaterRenewals
        ? [
            renderParagraph(
              `Monthly renewals before ${formatEmailDate(complimentaryThrough)} are included at no charge. The next renewal date is not the end of this complimentary access.`,
            ),
          ]
        : []),
      renderParagraph('Your monthly watch allowance and subscription controls are available from the account area.'),
    ],
    callToAction: {
      label: 'View Subscription',
      url: getRayd8Url('/subscription'),
    },
  })

  return { html, subject }
}
