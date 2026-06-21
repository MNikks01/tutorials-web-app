'use client'

import { useEffect } from 'react'

export default function DocsError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    // Phase 10: report to Sentry.
    console.error(error)
  }, [error])

  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-2xl font-bold">Something went wrong</h1>
      <p className="text-muted mt-2">
        We couldn’t load this documentation right now. Please try again.
      </p>
      <button
        type="button"
        onClick={reset}
        className="bg-accent text-accent-fg mt-6 inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-medium hover:opacity-90"
      >
        Retry
      </button>
    </div>
  )
}
