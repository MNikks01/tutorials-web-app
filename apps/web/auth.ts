import NextAuth from 'next-auth'
import { authConfig, enabledProviders } from '@docshub/auth/config'

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig)
export { enabledProviders }
