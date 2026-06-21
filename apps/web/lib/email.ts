import { Resend } from 'resend'
import { enqueueEmail } from '@docshub/jobs'

let client: Resend | null = null
let resolved = false

/** Lazy Resend client. No-op when RESEND_API_KEY is absent (dev/build safe). */
function getClient(): Resend | null {
  if (!resolved) {
    resolved = true
    const key = process.env.RESEND_API_KEY
    if (key) client = new Resend(key)
  }
  return client
}

/**
 * Send a transactional email. Prefers the durable BullMQ queue (retries via the worker) when
 * Redis is configured; otherwise sends directly via Resend. Fail-soft: never throws.
 */
export async function sendEmail(opts: {
  to: string
  subject: string
  html: string
}): Promise<void> {
  try {
    const queued = await enqueueEmail(opts)
    if (queued) return

    const c = getClient()
    if (!c) return
    await c.emails.send({
      from: process.env.EMAIL_FROM ?? 'noreply@docshub.local',
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    })
  } catch {
    // email delivery is best-effort at the request edge
  }
}
