import type { NextAuthConfig } from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GitHub from 'next-auth/providers/github'
import Google from 'next-auth/providers/google'
import Resend from 'next-auth/providers/resend'
import { prisma } from '@docshub/database'
import type { Role } from '@docshub/shared'

// Providers are enabled only when their env credentials are present, so each app/process can
// run without every secret configured. Auth.js auto-reads AUTH_GITHUB_ID/SECRET etc.
const providers: NextAuthConfig['providers'] = []
const enabled: string[] = []

if (process.env.AUTH_GITHUB_ID) {
  // Link by verified email: GitHub verifies email ownership, so a user who first
  // signed in with another provider can also sign in with GitHub on the same email.
  providers.push(GitHub({ allowDangerousEmailAccountLinking: true }))
  enabled.push('github')
}
if (process.env.AUTH_GOOGLE_ID) {
  // Google verifies email ownership, so linking by email is safe here too.
  providers.push(Google({ allowDangerousEmailAccountLinking: true }))
  enabled.push('google')
}
if (process.env.RESEND_API_KEY) {
  providers.push(
    Resend({
      apiKey: process.env.RESEND_API_KEY,
      from: process.env.EMAIL_FROM ?? 'noreply@docshub.local',
    }),
  )
  enabled.push('resend')
}

/** Provider ids configured in this environment (drives the sign-in UI). */
export const enabledProviders = enabled

/**
 * Shared Auth.js config used by both `apps/web` and `apps/admin`. Database session strategy;
 * the user's role is copied onto the session in the callback (see each app's next-auth.d.ts
 * for the Session type augmentation).
 */
export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  trustHost: true,
  pages: { signIn: '/sign-in' },
  providers,
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        const target = session.user as { id?: string; role?: Role }
        target.id = user.id
        target.role = (user as { role?: Role }).role ?? 'USER'
      }
      return session
    },
  },
}
