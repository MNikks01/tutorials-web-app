'use server'

import { prisma } from '@docshub/database'
import { newsletterSchema } from '@docshub/shared'
import { captureEvent } from './analytics'
import { sendEmail } from './email'
import { signToken } from './newsletter-token'
import { site } from './site'

export interface NewsletterState {
  ok: boolean
  message: string
}

/**
 * Capture a subscriber (stored PENDING) and send a double-opt-in confirmation email. The email
 * link carries an HMAC token verified by /api/newsletter/confirm. Used with `useActionState`.
 */
export async function subscribeNewsletter(
  _prev: NewsletterState,
  formData: FormData,
): Promise<NewsletterState> {
  const parsed = newsletterSchema.safeParse({
    email: formData.get('email'),
    source: formData.get('source') || undefined,
  })
  if (!parsed.success) return { ok: false, message: 'Please enter a valid email address.' }

  await prisma.newsletterSubscriber.upsert({
    where: { email: parsed.data.email },
    update: {},
    create: { email: parsed.data.email, source: parsed.data.source, status: 'PENDING' },
  })

  const token = signToken(parsed.data.email, process.env.AUTH_SECRET ?? '')
  const confirmUrl = `${site.url}/api/newsletter/confirm?email=${encodeURIComponent(parsed.data.email)}&token=${token}`
  await sendEmail({
    to: parsed.data.email,
    subject: `Confirm your ${site.name} subscription`,
    html: `<p>Thanks for subscribing to ${site.name}.</p><p><a href="${confirmUrl}">Confirm your subscription</a></p>`,
  })

  await captureEvent('newsletter_signup', parsed.data.email, { source: parsed.data.source })
  return { ok: true, message: 'Almost there — check your inbox to confirm.' }
}
