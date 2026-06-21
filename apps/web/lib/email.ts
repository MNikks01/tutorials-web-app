import { Resend } from 'resend'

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

/** Send a transactional email. Fail-soft: never throws into the caller. */
export async function sendEmail(opts: {
  to: string
  subject: string
  html: string
}): Promise<void> {
  const c = getClient()
  if (!c) return
  try {
    await c.emails.send({
      from: process.env.EMAIL_FROM ?? 'noreply@docshub.local',
      to: opts.to,
      subject: opts.subject,
      html: opts.html,
    })
  } catch {
    // email delivery is best-effort here; a real worker would retry
  }
}
