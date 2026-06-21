import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { getCurrentUser, getCurrentPlan } from '@/lib/current-user'
import { createCheckoutSession, createPortalSession } from '@/lib/billing-actions'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'Read free, or go Pro for full downloads, offline docs, and an ad-free experience.',
  alternates: { canonical: '/pricing' },
}

const freeFeatures = ['Read all public docs online', 'Download individual pages', 'Newsletter']
const proFeatures = [
  'Download entire docs & categories',
  'PDF bundles & offline packages',
  'Premium content',
  'No ads',
]

export default async function PricingPage() {
  const [user, plan] = await Promise.all([getCurrentUser(), getCurrentPlan()])
  const isPro = plan.plan === 'PRO'

  return (
    <div className="mx-auto max-w-4xl px-4 py-16">
      <div className="text-center">
        <h1 className="text-3xl font-bold">Pricing</h1>
        <p className="text-muted mt-2">Start free. Upgrade when you want more.</p>
      </div>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        {/* Free */}
        <div className="border-border rounded-xl border p-6">
          <h2 className="text-lg font-semibold">Free</h2>
          <p className="mt-1 text-3xl font-bold">$0</p>
          <ul className="text-muted mt-6 space-y-2 text-sm">
            {freeFeatures.map((f) => (
              <li key={f}>✓ {f}</li>
            ))}
          </ul>
        </div>

        {/* Pro */}
        <div className="border-accent rounded-xl border-2 p-6">
          <h2 className="text-lg font-semibold">Pro</h2>
          <p className="mt-1 text-3xl font-bold">
            $9 <span className="text-muted text-base font-normal">/ month</span>
          </p>
          <ul className="text-muted mt-6 space-y-2 text-sm">
            {proFeatures.map((f) => (
              <li key={f}>✓ {f}</li>
            ))}
          </ul>

          <div className="mt-8">
            {!user ? (
              <Link
                href="/sign-in"
                className="bg-accent text-accent-fg block w-full rounded-md px-4 py-2 text-center text-sm font-medium hover:opacity-90"
              >
                Sign in to upgrade
              </Link>
            ) : isPro ? (
              <form action={createPortalSession}>
                <button
                  type="submit"
                  className="border-border hover:bg-surface w-full rounded-md border px-4 py-2 text-sm font-medium"
                >
                  Manage billing
                </button>
              </form>
            ) : (
              <form action={createCheckoutSession}>
                <button
                  type="submit"
                  className="bg-accent text-accent-fg w-full rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
                >
                  Upgrade to Pro
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
