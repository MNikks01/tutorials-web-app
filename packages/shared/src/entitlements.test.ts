import { describe, it, expect } from 'vitest'
import { canDownloadBundle, canReadPremium, adsDisabled, hasRole } from './entitlements'

describe('entitlements', () => {
  it('allows active PRO subscribers to download bundles', () => {
    expect(canDownloadBundle({ plan: 'PRO', status: 'ACTIVE' })).toBe(true)
  })

  it('denies free users', () => {
    expect(canDownloadBundle({ plan: 'FREE', status: 'ACTIVE' })).toBe(false)
  })

  it('denies past-due subscribers', () => {
    expect(canDownloadBundle({ plan: 'PRO', status: 'PAST_DUE' })).toBe(false)
  })

  it('ties ads-off and premium access to bundle entitlement', () => {
    const pro = { plan: 'PRO', status: 'ACTIVE' } as const
    expect(adsDisabled(pro)).toBe(true)
    expect(canReadPremium(pro)).toBe(true)
  })
})

describe('hasRole (RBAC)', () => {
  it('grants when role meets the minimum', () => {
    expect(hasRole('ADMIN', 'EDITOR')).toBe(true)
    expect(hasRole('EDITOR', 'EDITOR')).toBe(true)
  })
  it('denies when role is below the minimum', () => {
    expect(hasRole('USER', 'EDITOR')).toBe(false)
    expect(hasRole('GUEST', 'USER')).toBe(false)
  })
})
