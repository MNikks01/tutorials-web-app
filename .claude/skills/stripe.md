# Skill: Stripe

Subscriptions/billing. See `lib/stripe.ts`, `lib/billing.ts`, `lib/billing-actions.ts`,
`/api/webhooks/stripe`. ADR-0005-adjacent; entitlement model in `database-schema.md`.

## Client

- **Lazy** client (`getStripe()`) — constructed on first use, so `next build` needs no key.
  Same pattern as S3/Typesense/Resend.

## Checkout & portal (server actions)

- `createCheckoutSession`: reuse/create a Customer, stamp `userId` into both `metadata` and
  `subscription_data.metadata`, `redirect(checkout.url)`.
- `createPortalSession`: open the billing portal for the stored `stripeCustomerId`.

## Webhook (`/api/webhooks/stripe`)

- **Verify the signature against the raw body** (`await req.text()`), return 400 on failure.
- Handle `checkout.session.completed` + `customer.subscription.{created,updated,deleted}`.
- **Idempotent**: `upsert` Subscription + Entitlement keyed by `userId` (read from
  `sub.metadata.userId`). Write an `AuditLog`; fire a PostHog `subscription_*` event.
- Pure mapping lives in `lib/billing.ts` (`mapStripeStatus`, `entitlementForStatus`) — unit
  tested, no Stripe/DB imports.

## Entitlements

- `Entitlement` (canDownloadBundles / adsDisabled / premiumAccess) is derived from
  subscription status. `getCurrentPlan()` reads it; premium gating + ads-off + downloads all
  key off `canDownloadBundle`/`canReadPremium`.

## Local testing

`stripe listen --forward-to localhost:3000/api/webhooks/stripe`; set `STRIPE_PRICE_PRO_MONTHLY`.
