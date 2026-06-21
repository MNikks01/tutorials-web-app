'use client'

import { useActionState } from 'react'
import { subscribeNewsletter, type NewsletterState } from '@/lib/newsletter-actions'

const initial: NewsletterState = { ok: false, message: '' }

export function NewsletterForm({ source }: { source?: string }) {
  const [state, action, pending] = useActionState(subscribeNewsletter, initial)

  return (
    <form action={action} className="max-w-md">
      <input type="hidden" name="source" value={source ?? ''} />
      <div className="flex gap-2">
        <label htmlFor="nl-email" className="sr-only">
          Email address
        </label>
        <input
          id="nl-email"
          name="email"
          type="email"
          required
          placeholder="you@example.com"
          className="border-border bg-bg focus-visible:border-accent w-full rounded-md border px-4 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={pending}
          className="bg-accent text-accent-fg rounded-md px-4 py-2 text-sm font-medium hover:opacity-90 disabled:opacity-50"
        >
          {pending ? '…' : 'Subscribe'}
        </button>
      </div>
      {state.message ? (
        <p className={`mt-2 text-sm ${state.ok ? 'text-success' : 'text-danger'}`} role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  )
}
