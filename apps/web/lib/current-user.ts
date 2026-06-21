import { prisma } from '@docshub/database'
import type { Plan, SessionUser } from '@docshub/shared'
import { auth } from '@/auth'

/** The signed-in user (Auth.js session), or null for anonymous visitors. */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const session = await auth()
  if (!session?.user) return null
  return {
    id: session.user.id,
    email: session.user.email ?? '',
    name: session.user.name ?? null,
    image: session.user.image ?? null,
    role: session.user.role,
  }
}

/**
 * The current user's plan. Billing lands in Phase 4; until a subscription/entitlement exists
 * everyone resolves to FREE. Premium gating already consumes this (see docs reading page).
 */
export async function getCurrentPlan(): Promise<Plan> {
  const session = await auth()
  if (!session?.user) return { plan: 'FREE', status: 'ACTIVE' }
  const entitlement = await prisma.entitlement.findUnique({
    where: { userId: session.user.id },
  })
  return entitlement?.premiumAccess
    ? { plan: 'PRO', status: 'ACTIVE' }
    : { plan: 'FREE', status: 'ACTIVE' }
}
