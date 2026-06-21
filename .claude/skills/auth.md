# Skill: Auth.js (NextAuth v5)

Authentication + RBAC. Shared config in `@docshub/auth/config`; see ADR-0006, ADR-0007.

## Setup

- One shared `authConfig` (Prisma adapter, **database** session strategy) consumed by both
  apps: `export const { handlers, auth, signIn, signOut } = NextAuth(authConfig)`.
- Providers are enabled per-env (GitHub/Google/Resend) so dev runs without every secret.
- Role is copied onto the session in the `session` callback; each app augments the `Session`
  type in `types/next-auth.d.ts`.

## Patterns

- **Read session (server):** `const session = await auth()`. `lib/current-user.ts` wraps it.
- **Protect a page:** in a server component/layout, `if (!session?.user) redirect('/sign-in')`.
  Admin uses `requireEditor()`/`requireAdmin()` guards (redirect on fail).
- **RBAC:** `hasRole(role, min)` + `requireRole` from `@docshub/shared` / `@docshub/auth/rbac`.
  Enforce on **every** mutation/server action.
- **Keep marketing/docs static:** never call `auth()` in the global layout — read auth state
  **client-side** (`SessionProvider` + `useSession`) so public pages stay `○`/`●`. Only
  user-specific pages call `auth()` (and become dynamic `ƒ`).
- **Sign-in actions:** server actions calling `signIn(provider, { redirectTo })`.

## Gotchas

- next-auth v5 + pnpm hits TS2742 ("inferred type cannot be named") — the Next tsconfig preset
  sets `declaration: false` to fix it.
- Cross-app sessions share a cookie only on a common domain (prod); dev origins (:3000/:3001)
  sign in independently.
