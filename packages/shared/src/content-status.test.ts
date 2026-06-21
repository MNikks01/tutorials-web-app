import { describe, it, expect } from 'vitest'
import { allowedTransitions, canTransition } from './content-status'

describe('content status workflow', () => {
  it('lists transitions from each state', () => {
    expect(allowedTransitions('DRAFT')).toContain('PUBLISHED')
    expect(allowedTransitions('PUBLISHED')).toEqual(['ARCHIVED'])
  })
  it('validates legal transitions', () => {
    expect(canTransition('DRAFT', 'IN_REVIEW')).toBe(true)
    expect(canTransition('IN_REVIEW', 'PUBLISHED')).toBe(true)
    expect(canTransition('ARCHIVED', 'PUBLISHED')).toBe(true)
  })
  it('rejects illegal transitions', () => {
    expect(canTransition('DRAFT', 'ARCHIVED')).toBe(false)
    expect(canTransition('PUBLISHED', 'DRAFT')).toBe(false)
  })
})
