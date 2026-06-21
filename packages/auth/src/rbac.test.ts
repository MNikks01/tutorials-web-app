import { describe, it, expect } from 'vitest'
import { requireRole, can, ForbiddenError } from './rbac'
import type { SessionUser } from '@docshub/shared'

const editor: SessionUser = { id: '1', email: 'e@x.io', name: null, image: null, role: 'EDITOR' }
const user: SessionUser = { id: '2', email: 'u@x.io', name: null, image: null, role: 'USER' }

describe('requireRole', () => {
  it('returns the user when role suffices', () => {
    expect(requireRole(editor, 'EDITOR')).toBe(editor)
  })
  it('throws for insufficient role', () => {
    expect(() => requireRole(user, 'EDITOR')).toThrow(ForbiddenError)
  })
  it('throws when unauthenticated', () => {
    expect(() => requireRole(null, 'USER')).toThrow(ForbiddenError)
  })
})

describe('can', () => {
  it('is false for anonymous', () => {
    expect(can(null, 'USER')).toBe(false)
  })
  it('is true when role meets minimum', () => {
    expect(can(editor, 'USER')).toBe(true)
  })
})
