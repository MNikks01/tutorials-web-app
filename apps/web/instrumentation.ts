import type { Instrumentation } from 'next'

/** Server-side Sentry init. Inert unless SENTRY_DSN is set (no errors at build/dev). */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.SENTRY_DSN) {
    const Sentry = await import('@sentry/nextjs')
    Sentry.init({ dsn: process.env.SENTRY_DSN, tracesSampleRate: 0.1 })
  }
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (process.env.SENTRY_DSN) {
    const Sentry = await import('@sentry/nextjs')
    Sentry.captureRequestError(...args)
  }
}
