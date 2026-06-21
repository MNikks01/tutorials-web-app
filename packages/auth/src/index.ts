export * from './rbac'

/**
 * Auth.js (NextAuth) configuration lives here once wired up in Phase 3.
 * Providers: Email (magic link via Resend), Google OAuth, GitHub OAuth.
 * Adapter: Prisma (@docshub/database). Sessions: database strategy with role on the token.
 * See docs/15-security-strategy.md and .claude/project/roadmap.md (Phase 3).
 *
 * Placeholder kept intentionally minimal to avoid coupling the scaffold to a specific
 * Auth.js minor version before Phase 3 implementation.
 */
export const AUTH_PROVIDERS = ['email', 'google', 'github'] as const
export type AuthProvider = (typeof AUTH_PROVIDERS)[number]
