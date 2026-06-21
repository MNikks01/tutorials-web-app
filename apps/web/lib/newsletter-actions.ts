'use server'

import { prisma } from '@docshub/database'
import { newsletterSchema } from '@docshub/shared'
import { captureEvent } from './analytics'

export interface NewsletterState {
  ok: boolean
  message: string
}

/**
 * Capture a newsletter subscriber (double opt-in: stored as PENDING; the confirmation email
 * is sent by the email worker in a later phase). Used with `useActionState`.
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

  await captureEvent('newsletter_signup', parsed.data.email, { source: parsed.data.source })
  return { ok: true, message: 'Almost there — check your inbox to confirm.' }
}
