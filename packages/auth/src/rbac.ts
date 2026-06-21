import { hasRole, type Role, type SessionUser } from '@docshub/shared'

export class ForbiddenError extends Error {
  constructor(message = 'Forbidden') {
    super(message)
    this.name = 'ForbiddenError'
  }
}

/** Throw unless the user meets the required role. Use in server actions / handlers. */
export function requireRole(user: SessionUser | null, required: Role): SessionUser {
  if (!user) throw new ForbiddenError('Authentication required')
  if (!hasRole(user.role, required)) throw new ForbiddenError(`Requires role ${required}`)
  return user
}

/** Non-throwing check for conditional UI. */
export function can(user: SessionUser | null, required: Role): boolean {
  return !!user && hasRole(user.role, required)
}
