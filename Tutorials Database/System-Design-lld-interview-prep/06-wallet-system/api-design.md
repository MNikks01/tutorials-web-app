# Wallet System — API Design

Base URL: `https://api.wallet.example.com/v1`
Auth: Bearer JWT + MFA challenge for high-value txns.
**All mutating endpoints require `Idempotency-Key`** — non-negotiable.

---

## POST /wallets

Create wallet.

```json
{ "userId": "u_..." }
```
**Response 201**: `{ "walletId": "wal_...", "accounts": [{ "currency":"INR", "id":"acc_..." }] }`

---

## GET /wallets/:walletId

```json
{
  "walletId":"wal_...",
  "userId":"u_...",
  "accounts":[
    { "id":"acc_inr", "currency":"INR", "balanceMinor":150000, "availableMinor":140000, "heldMinor":10000 }
  ]
}
```

---

## POST /transactions/topup

```json
{
  "walletId":"wal_...",
  "accountId":"acc_inr",
  "amountMinor": 50000,
  "currency":"INR",
  "paymentMethodId":"pm_..."
}
```

Headers: `Idempotency-Key`, `MFA-Token` (for high value).

**Response 200/201**
```json
{
  "transactionId":"txn_...",
  "status":"PENDING",   // or SUCCEEDED if synchronous rail
  "amountMinor":50000,
  "currency":"INR",
  "createdAt":"...",
  "railRef":"stripe_pi_..."
}
```

**Errors**
| Code | HTTP |
|---|---|
| `PAYMENT_METHOD_INVALID` | 422 |
| `RISK_DENIED` | 403 |
| `RAIL_FAILED` | 502 (retryable) |
| `DAILY_LIMIT_EXCEEDED` | 429 |

---

## POST /transactions/transfer

```json
{
  "fromAccountId":"acc_inr_a",
  "toAccountId":"acc_inr_b",
  "amountMinor":10000,
  "currency":"INR",
  "note":"Lunch"
}
```

Headers: `Idempotency-Key`.

**Response 200**
```json
{
  "transactionId":"txn_...",
  "status":"SUCCEEDED",
  "fromBalanceMinor":140000,
  "toBalanceMinor":50000
}
```

**Errors**: `INSUFFICIENT_FUNDS` (422), `CURRENCY_MISMATCH` (422), `ACCOUNT_FROZEN` (403).

---

## POST /transactions/pay

Pay a merchant.

```json
{
  "fromAccountId":"acc_inr",
  "merchantId":"mch_...",
  "amountMinor": 30000,
  "currency":"INR",
  "orderId":"ord_..."
}
```

---

## POST /transactions/withdraw

```json
{ "accountId":"acc_inr", "amountMinor": 100000, "paymentMethodId":"pm_bank" }
```

Async by design (NEFT can take hours). Status updates via webhook.

---

## POST /transactions/:id/refund

```json
{ "amountMinor": 30000, "reason": "Item not delivered" }
```

Only by merchant or admin. Refunds capped at refundable remaining.

---

## POST /holds

Create authorization hold (card pre-auth pattern).

```json
{ "accountId":"acc_inr", "amountMinor":200000, "expiresInSeconds": 604800 }
```

**Response 201**: `{ "holdId":"hld_...", "expiresAt":"..." }`

---

## POST /holds/:id/capture

```json
{ "amountMinor": 180000 }
```

Captures all or part of the hold.

---

## POST /holds/:id/release

Releases unused hold.

---

## GET /accounts/:id/statement?cursor=...&limit=50

Paginated statement.

```json
{
  "accountId":"acc_...",
  "entries":[
    { "txnId":"txn_...", "type":"TRANSFER", "direction":"DEBIT", "amountMinor":10000, "balanceAfter":140000, "postedAt":"...", "counterparty":"acc_..." }
  ],
  "nextCursor":"..."
}
```

---

## POST /webhooks/rail

Inbound from PSPs / banks; HMAC verified.

```json
{ "type":"payment_succeeded", "data":{ "railRef":"...", "amountMinor":50000 } }
```

---

## Validation

- All amounts in integer minor units (paise/cents).
- Currency 3-letter ISO 4217.
- Idempotency key UUID v4, max 64 chars.
- Daily caps configurable per user tier.

## Error Envelope

```json
{ "error": { "code":"INSUFFICIENT_FUNDS", "message":"...", "details": {} } }
```

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /transfer` | 10 rps per user |
| `POST /topup` | 5 rps per user |
| `GET /statement` | 30 rps per user |

## Versioning

URI versioning. v1 supported ≥ 24 months after v2 launch.

## Security

- MFA required for `withdraw`, `transfer > ₹1L`.
- Webhook signature verification mandatory.
- Audit-log every mutation with `(user, action, before, after)`.
