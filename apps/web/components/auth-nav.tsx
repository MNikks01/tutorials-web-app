'use client'

import Link from 'next/link'
import { useSession, signOut } from 'next-auth/react'
import { Button } from '@docshub/ui'

/** Client auth state so server pages (marketing/docs) stay statically rendered. */
export function AuthNav() {
  const { data, status } = useSession()

  if (status === 'loading') {
    return (
      <span className="text-muted text-sm" aria-hidden>
        ·
      </span>
    )
  }

  if (data?.user) {
    return (
      <div className="flex items-center gap-3">
        <Link href="/account" className="text-muted hover:text-fg text-sm">
          {data.user.name ?? 'Account'}
        </Link>
        <Button variant="ghost" size="sm" onClick={() => signOut({ callbackUrl: '/' })}>
          Sign out
        </Button>
      </div>
    )
  }

  return (
    <Link href="/sign-in" className="text-muted hover:text-fg text-sm">
      Sign in
    </Link>
  )
}
