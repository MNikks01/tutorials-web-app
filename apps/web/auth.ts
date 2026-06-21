import NextAuth, { type NextAuthConfig } from 'next-auth'
import { PrismaAdapter } from '@auth/prisma-adapter'
import GitHub from 'next-auth/providers/github'
import Google from 'next-auth/providers/google'
import Resend from 'next-auth/providers/resend'
import { prisma } from '@docshub/database'
import type { Role } from '@docshub/shared'

// Providers are enabled only when their env credentials are present, so local dev works
// without every secret configured. Auth.js auto-reads AUTH_GITHUB_ID/SECRET etc.
const providers: NextAuthConfig['providers'] = []
const enabled: string[] = []

if (process.env.AUTH_GITHUB_ID) {
  providers.push(GitHub)
  enabled.push('github')
}
if (process.env.AUTH_GOOGLE_ID) {
  providers.push(Google)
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

/** Provider ids that are configured in this environment (drives the sign-in UI). */
export const enabledProviders = enabled

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: { strategy: 'database' },
  trustHost: true,
  pages: { signIn: '/sign-in' },
  providers,
  callbacks: {
    session({ session, user }) {
      if (session.user) {
        session.user.id = user.id
        session.user.role = (user as { role?: Role }).role ?? 'USER'
      }
      return session
    },
  },
})
