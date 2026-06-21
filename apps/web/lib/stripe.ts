import Stripe from 'stripe'

let client: Stripe | null = null

/**
 * Lazily construct the Stripe client so importing this module (e.g. during `next build`)
 * never requires the secret key. Throws only when actually used without configuration.
 */
export function getStripe(): Stripe {
  if (!client) {
    const key = process.env.STRIPE_SECRET_KEY
    if (!key) throw new Error('STRIPE_SECRET_KEY is not set')
    client = new Stripe(key)
  }
  return client
}

export function appUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
}
