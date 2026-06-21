'use server'

import { redirect } from 'next/navigation'
import { prisma } from '@docshub/database'
import { auth } from '@/auth'
import { getStripe, appUrl } from './stripe'

/** Start a Stripe Checkout session for the Pro plan and redirect the user to it. */
export async function createCheckoutSession() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const priceId = process.env.STRIPE_PRICE_PRO_MONTHLY
  if (!priceId) throw new Error('STRIPE_PRICE_PRO_MONTHLY is not set')

  const stripe = getStripe()
  const existing = await prisma.subscription.findUnique({ where: { userId: session.user.id } })

  let customerId = existing?.stripeCustomerId ?? undefined
  if (!customerId) {
    const customer = await stripe.customers.create({
      email: session.user.email ?? undefined,
      metadata: { userId: session.user.id },
    })
    customerId = customer.id
  }

  const checkout = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: customerId,
    line_items: [{ price: priceId, quantity: 1 }],
    metadata: { userId: session.user.id },
    subscription_data: { metadata: { userId: session.user.id } },
    success_url: `${appUrl()}/account?checkout=success`,
    cancel_url: `${appUrl()}/pricing?checkout=cancelled`,
  })

  if (checkout.url) redirect(checkout.url)
}

/** Open the Stripe billing portal for the current subscriber. */
export async function createPortalSession() {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const sub = await prisma.subscription.findUnique({ where: { userId: session.user.id } })
  if (!sub?.stripeCustomerId) redirect('/pricing')

  const stripe = getStripe()
  const portal = await stripe.billingPortal.sessions.create({
    customer: sub.stripeCustomerId,
    return_url: `${appUrl()}/account`,
  })
  redirect(portal.url)
}
