import { NextResponse } from 'next/server'
import type Stripe from 'stripe'
import { prisma } from '@docshub/database'
import { getStripe } from '@/lib/stripe'
import { mapStripeStatus, entitlementForStatus } from '@/lib/billing'
import { captureEvent } from '@/lib/analytics'

export const dynamic = 'force-dynamic'

/**
 * Stripe webhook. Verifies the signature against the raw body, then syncs Subscription +
 * Entitlement from the source of truth (Stripe). Handlers are idempotent (upserts keyed by
 * userId), so redelivered events are safe.
 */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  const signature = req.headers.get('stripe-signature')
  if (!secret || !signature) {
    return NextResponse.json(
      { error: { code: 'NO_SIGNATURE', message: 'Missing signature' } },
      { status: 400 },
    )
  }

  const stripe = getStripe()
  const raw = await req.text()
  let event: Stripe.Event
  try {
    event = stripe.webhooks.constructEvent(raw, signature, secret)
  } catch {
    return NextResponse.json(
      { error: { code: 'BAD_SIGNATURE', message: 'Invalid signature' } },
      { status: 400 },
    )
  }

  try {
    if (event.type === 'checkout.session.completed') {
      const checkout = event.data.object as Stripe.Checkout.Session
      if (checkout.subscription) {
        const sub = await stripe.subscriptions.retrieve(checkout.subscription as string)
        await syncSubscription(sub)
      }
    } else if (
      event.type === 'customer.subscription.created' ||
      event.type === 'customer.subscription.updated' ||
      event.type === 'customer.subscription.deleted'
    ) {
      await syncSubscription(event.data.object as Stripe.Subscription)
    }
  } catch (err) {
    console.error('Stripe webhook handling failed', err)
    return NextResponse.json(
      { error: { code: 'HANDLER_ERROR', message: 'Failed to process event' } },
      { status: 500 },
    )
  }

  return NextResponse.json({ received: true })
}

async function syncSubscription(sub: Stripe.Subscription) {
  const userId = sub.metadata?.userId
  if (!userId) return // Not a DocsHub-originated subscription.

  const status = mapStripeStatus(sub.status)
  const ent = entitlementForStatus(sub.status)
  const customerId = typeof sub.customer === 'string' ? sub.customer : sub.customer.id
  const priceId = sub.items.data[0]?.price.id ?? null
  const currentPeriodEnd = new Date(sub.current_period_end * 1000)

  await prisma.subscription.upsert({
    where: { userId },
    create: {
      userId,
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      status,
      priceId,
      currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
    update: {
      stripeCustomerId: customerId,
      stripeSubscriptionId: sub.id,
      status,
      priceId,
      currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
    },
  })

  await prisma.entitlement.upsert({
    where: { userId },
    create: { userId, ...ent },
    update: ent,
  })

  await prisma.auditLog.create({
    data: {
      actorId: userId,
      action: `subscription.${status.toLowerCase()}`,
      entity: 'Subscription',
      entityId: sub.id,
    },
  })
  await captureEvent(`subscription_${status.toLowerCase()}`, userId, { priceId })
}
