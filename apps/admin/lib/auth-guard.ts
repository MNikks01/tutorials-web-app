import { redirect } from 'next/navigation'
import { hasRole, type Role, type SessionUser } from '@docshub/shared'
import { auth } from '@/auth'

/** Require a signed-in user with at least `min` role; redirect otherwise. */
async function requireRoleUser(min: Role): Promise<SessionUser> {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  if (!hasRole(session.user.role, min)) redirect('/denied')
  return {
    id: session.user.id,
    email: session.user.email ?? '',
    name: session.user.name ?? null,
    image: session.user.image ?? null,
    role: session.user.role,
  }
}

export const requireEditor = () => requireRoleUser('EDITOR')
export const requireAdmin = () => requireRoleUser('ADMIN')
