import { describe, it, expect } from 'vitest'
import { signToken, verifyToken } from './newsletter-token'

describe('newsletter token', () => {
  const secret = 'test-secret'

  it('verifies a token it produced', () => {
    const token = signToken('a@b.io', secret)
    expect(verifyToken('a@b.io', token, secret)).toBe(true)
  })
  it('rejects a tampered email', () => {
    const token = signToken('a@b.io', secret)
    expect(verifyToken('c@d.io', token, secret)).toBe(false)
  })
  it('rejects a wrong secret', () => {
    const token = signToken('a@b.io', secret)
    expect(verifyToken('a@b.io', token, 'other')).toBe(false)
  })
  it('rejects garbage of a different length', () => {
    expect(verifyToken('a@b.io', 'short', secret)).toBe(false)
  })
})
