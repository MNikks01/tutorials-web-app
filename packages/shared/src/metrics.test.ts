import { describe, it, expect } from 'vitest'
import { conversionRate } from './metrics'

describe('conversionRate', () => {
  it('computes a one-decimal percentage', () => {
    expect(conversionRate(100, 25)).toBe(25)
    expect(conversionRate(3, 1)).toBe(33.3)
  })
  it('is safe at zero total', () => {
    expect(conversionRate(0, 0)).toBe(0)
  })
})
