import { createHmac, timingSafeEqual } from 'node:crypto'

/** Deterministic HMAC token for double-opt-in confirmation (no DB column needed). */
export function signToken(value: string, secret: string): string {
  return createHmac('sha256', secret).update(value).digest('hex')
}

/** Constant-time verification of a confirmation token. */
export function verifyToken(value: string, token: string, secret: string): boolean {
  const expected = signToken(value, secret)
  if (token.length !== expected.length) return false
  return timingSafeEqual(Buffer.from(token), Buffer.from(expected))
}
