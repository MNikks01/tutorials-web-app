import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth, signOut } from '@/auth'
import { getCurrentPlan } from '@/lib/current-user'
import { createCheckoutSession, createPortalSession } from '@/lib/billing-actions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Account',
  robots: { index: false },
}

export default async function AccountPage() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')
  const plan = await getCurrentPlan()
  const user = session.user

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-2xl font-bold">Account</h1>

      <dl className="divide-border border-border mt-8 divide-y rounded-lg border">
        {[
          ['Name', user.name ?? '—'],
          ['Email', user.email ?? '—'],
          ['Role', user.role],
          ['Plan', plan.plan],
        ].map(([label, value]) => (
          <div key={label} className="flex items-center justify-between px-4 py-3">
            <dt className="text-muted text-sm">{label}</dt>
            <dd className="text-sm font-medium">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-6">
        {plan.plan === 'PRO' ? (
          <form action={createPortalSession}>
            <button
              type="submit"
              className="border-border hover:bg-surface rounded-md border px-4 py-2 text-sm"
            >
              Manage billing
            </button>
          </form>
        ) : (
          <form action={createCheckoutSession}>
            <button
              type="submit"
              className="bg-accent text-accent-fg rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
            >
              Upgrade to Pro
            </button>
          </form>
        )}
      </div>

      <nav aria-label="Account sections" className="mt-6 flex gap-4 text-sm">
        <span className="text-muted">Bookmarks, history & downloads arrive in later phases.</span>
      </nav>

      <form
        action={async () => {
          'use server'
          await signOut({ redirectTo: '/' })
        }}
        className="mt-8"
      >
        <button
          type="submit"
          className="border-border hover:bg-surface rounded-md border px-4 py-2 text-sm"
        >
          Sign out
        </button>
      </form>
    </div>
  )
}
