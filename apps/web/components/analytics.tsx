'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import posthog from 'posthog-js'

const KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY

let initialized = false

/**
 * Client analytics: initializes PostHog once and captures a `$pageview` on every route change.
 * No-ops when no key is configured. Must be wrapped in <Suspense> (uses useSearchParams) so
 * statically-rendered pages stay static.
 */
export function Analytics() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    if (!KEY || initialized) return
    posthog.init(KEY, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
      capture_pageview: false,
      person_profiles: 'identified_only',
    })
    initialized = true
  }, [])

  useEffect(() => {
    if (!KEY) return
    const query = searchParams.toString()
    posthog.capture('$pageview', { path: query ? `${pathname}?${query}` : pathname })
  }, [pathname, searchParams])

  return null
}
