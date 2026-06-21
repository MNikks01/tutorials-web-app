import { PostHog } from 'posthog-node'

let client: PostHog | null = null
let initialized = false

/**
 * Server-side PostHog client. Fail-soft: if no key is configured it returns null and capture()
 * becomes a no-op, so analytics can never break a user flow. `flushAt: 1` sends immediately,
 * which suits short-lived server actions / route handlers.
 */
function getClient(): PostHog | null {
  if (!initialized) {
    initialized = true
    const key = process.env.NEXT_PUBLIC_POSTHOG_KEY
    if (key) {
      client = new PostHog(key, {
        host: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
        flushAt: 1,
        flushInterval: 0,
      })
    }
  }
  return client
}

/** Capture a server-side event. Never throws. */
export async function captureEvent(
  event: string,
  distinctId: string,
  properties?: Record<string, unknown>,
): Promise<void> {
  const c = getClient()
  if (!c) return
  try {
    c.capture({ distinctId, event, properties })
    await c.flush()
  } catch {
    // analytics must not break the request
  }
}
