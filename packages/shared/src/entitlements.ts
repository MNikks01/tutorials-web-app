import type { Plan } from './types'
import type { Role } from './constants'
import { ROLE_RANK } from './constants'

/** Whether a user may download full bundles (doc/category/PDF/offline). */
export function canDownloadBundle(plan: Plan): boolean {
  return plan.plan === 'PRO' && plan.status === 'ACTIVE'
}

/** Whether ads should be hidden for this plan. */
export function adsDisabled(plan: Plan): boolean {
  return canDownloadBundle(plan)
}

/** Whether premium content body should be served (vs. paywall preview). */
export function canReadPremium(plan: Plan): boolean {
  return canDownloadBundle(plan)
}

/** RBAC: does `role` meet the `required` minimum? */
export function hasRole(role: Role, required: Role): boolean {
  return ROLE_RANK[role] >= ROLE_RANK[required]
}
