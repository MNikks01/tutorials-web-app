/** Pure billing/entitlement mapping. No Stripe or DB imports — unit-testable. */

export type SubscriptionStatusDb = 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED'

export interface EntitlementState {
  plan: 'FREE' | 'PRO'
  canDownloadBundles: boolean
  adsDisabled: boolean
  premiumAccess: boolean
}

const FREE: EntitlementState = {
  plan: 'FREE',
  canDownloadBundles: false,
  adsDisabled: false,
  premiumAccess: false,
}

const PRO: EntitlementState = {
  plan: 'PRO',
  canDownloadBundles: true,
  adsDisabled: true,
  premiumAccess: true,
}

/** Entitlements granted for a given Stripe subscription status. */
export function entitlementForStatus(stripeStatus: string): EntitlementState {
  return stripeStatus === 'active' || stripeStatus === 'trialing' ? PRO : FREE
}

/** Map a Stripe subscription status to our DB enum. */
export function mapStripeStatus(stripeStatus: string): SubscriptionStatusDb {
  switch (stripeStatus) {
    case 'active':
      return 'ACTIVE'
    case 'trialing':
      return 'TRIALING'
    case 'past_due':
    case 'unpaid':
      return 'PAST_DUE'
    default:
      return 'CANCELED'
  }
}
