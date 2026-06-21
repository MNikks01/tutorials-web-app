import { describe, it, expect } from 'vitest'
import { entitlementForStatus, mapStripeStatus } from './billing'

describe('entitlementForStatus', () => {
  it('grants PRO for active/trialing', () => {
    expect(entitlementForStatus('active').premiumAccess).toBe(true)
    expect(entitlementForStatus('trialing').canDownloadBundles).toBe(true)
    expect(entitlementForStatus('active').adsDisabled).toBe(true)
  })
  it('falls back to FREE otherwise', () => {
    for (const s of ['past_due', 'canceled', 'unpaid', 'incomplete']) {
      expect(entitlementForStatus(s)).toMatchObject({ plan: 'FREE', premiumAccess: false })
    }
  })
})

describe('mapStripeStatus', () => {
  it('maps known statuses', () => {
    expect(mapStripeStatus('active')).toBe('ACTIVE')
    expect(mapStripeStatus('trialing')).toBe('TRIALING')
    expect(mapStripeStatus('past_due')).toBe('PAST_DUE')
    expect(mapStripeStatus('unpaid')).toBe('PAST_DUE')
  })
  it('treats anything else as canceled', () => {
    expect(mapStripeStatus('incomplete_expired')).toBe('CANCELED')
    expect(mapStripeStatus('paused')).toBe('CANCELED')
  })
})
