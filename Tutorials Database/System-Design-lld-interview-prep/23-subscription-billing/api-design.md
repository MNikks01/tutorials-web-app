# Subscription Billing — API Design

Base: `https://api.billing.example.com/v1`.

## POST /plans (admin)

```json
{ "id":"plan_pro","name":"Pro","priceMinor":99900,"currency":"USD","interval":"MONTH","intervalCount":1,"trialDays":14 }
```

## POST /subscriptions

```json
{ "customerId":"cus_..","planId":"plan_pro","paymentMethodId":"pm_..","addons":["addon_seats"],"couponCode":"WELCOME10" }
```
Headers: `Idempotency-Key`.

**Response 201**: `{ subscriptionId, status:'TRIALING'|'ACTIVE', currentPeriodEnd, firstInvoiceId }`.

## PATCH /subscriptions/:id
Upgrade/downgrade (`planId`), change addons.

## POST /subscriptions/:id/pause
## POST /subscriptions/:id/resume
## POST /subscriptions/:id/cancel
Cancel immediately or end-of-period via `cancelAt`.

## GET /subscriptions/:id
Full state + upcoming invoice preview.

## GET /invoices/:id

```json
{
  "id":"inv_..","status":"PAID","customerId":"cus_..","periodStart":"...","periodEnd":"...",
  "lines":[
    { "type":"PLAN","description":"Pro Monthly","amountMinor":99900 }
  ],
  "subtotal":99900,"taxMinor":17982,"creditMinor":0,"totalMinor":117882
}
```

## POST /invoices/:id/pay
Retry/manual.

## POST /webhooks/psp
Inbound PSP events; HMAC verified.

## Validation
- TrialDays ≥ 0.
- Cancellation in active state only.

## Idempotency
- Subscription creation idempotent on key.
- Invoice creation idempotent on `(subscriptionId, periodStart)`.
