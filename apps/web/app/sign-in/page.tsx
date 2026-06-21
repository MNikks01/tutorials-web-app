import type { Metadata } from 'next'
import { signIn, enabledProviders } from '@/auth'
import { Callout } from '@docshub/ui'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to DocsHub.',
  robots: { index: false },
}

const oauthLabels: Record<string, string> = {
  github: 'Continue with GitHub',
  google: 'Continue with Google',
}

export default function SignInPage() {
  return (
    <div className="mx-auto max-w-sm px-4 py-20">
      <h1 className="text-2xl font-bold">Sign in</h1>
      <p className="text-muted mt-2 text-sm">Read, bookmark, and continue where you left off.</p>

      <div className="mt-8 space-y-3">
        {(['github', 'google'] as const)
          .filter((id) => enabledProviders.includes(id))
          .map((id) => (
            <form
              key={id}
              action={async () => {
                'use server'
                await signIn(id, { redirectTo: '/' })
              }}
            >
              <button
                type="submit"
                className="border-border bg-surface hover:bg-border/40 w-full rounded-md border px-4 py-2 text-sm font-medium"
              >
                {oauthLabels[id]}
              </button>
            </form>
          ))}

        {enabledProviders.includes('resend') ? (
          <form
            action={async (formData: FormData) => {
              'use server'
              await signIn('resend', {
                email: String(formData.get('email')),
                redirectTo: '/',
              })
            }}
            className="space-y-2 pt-2"
          >
            <label htmlFor="email" className="sr-only">
              Email address
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className="border-border bg-bg focus-visible:border-accent w-full rounded-md border px-4 py-2 text-sm"
            />
            <button
              type="submit"
              className="bg-accent text-accent-fg w-full rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
            >
              Email me a magic link
            </button>
          </form>
        ) : null}

        {enabledProviders.length === 0 ? (
          <Callout variant="warning" title="No sign-in providers configured">
            Set <code>AUTH_GITHUB_ID</code>, <code>AUTH_GOOGLE_ID</code>, or{' '}
            <code>RESEND_API_KEY</code> in your environment to enable sign-in.
          </Callout>
        ) : null}
      </div>
    </div>
  )
}
