import { describe, it, expect } from 'vitest'
import { pricingLabel, titleCase } from './tools-format'

describe('pricingLabel', () => {
  it('labels free and freemium', () => {
    expect(pricingLabel('FREE')).toBe('Free')
    expect(pricingLabel('FREEMIUM')).toBe('Freemium')
  })
  it('shows a from-price for paid when available', () => {
    expect(pricingLabel('PAID', 2000)).toBe('From $20/mo')
    expect(pricingLabel('PAID')).toBe('Paid')
    expect(pricingLabel('PAID', null)).toBe('Paid')
  })
})

describe('titleCase', () => {
  it('title-cases enum values', () => {
    expect(titleCase('CHATBOTS')).toBe('Chatbots')
    expect(titleCase('PRODUCTIVITY')).toBe('Productivity')
  })
})
