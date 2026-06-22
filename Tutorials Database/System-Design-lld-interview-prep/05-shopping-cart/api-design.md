# Shopping Cart — API Design

Base URL: `https://api.shop.example.com/v1`
Auth: Bearer JWT for users; signed guest cookie for guests.
All mutations use `Idempotency-Key`. Optimistic locking via `If-Match: <version>`.

---

## GET /carts/:cartId

Return the priced cart.

**Response 200**
```json
{
  "cartId": "crt_...",
  "version": 7,
  "currency": "INR",
  "lines": [
    { "productId":"sku_123", "title":"Logitech MX", "qty":1, "unitPrice":7999, "discount":800, "subtotal":7199 }
  ],
  "appliedCoupons": [{ "code":"SUMMER25", "discount":1799 }],
  "totals": { "subtotal":7199, "discount":1799, "tax":972, "shipping":0, "grandTotal":6372 },
  "state": "ACTIVE"
}
```

---

## POST /carts/:cartId/items

Add or upsert item.

```json
{ "productId":"sku_123", "qty":1 }
```

**Headers**: `If-Match: 7`, `Idempotency-Key: ...`

**Response 200**: full priced cart, version incremented.

**Errors**
| Code | HTTP |
|---|---|
| `CART_CONFLICT` | 409 (stale `If-Match`) |
| `PRODUCT_UNAVAILABLE` | 422 |
| `QTY_EXCEEDED` | 422 (exceeds per-user limit) |

---

## PATCH /carts/:cartId/items/:productId

Update qty (qty=0 removes).

```json
{ "qty": 2 }
```

---

## DELETE /carts/:cartId/items/:productId

Remove.

---

## POST /carts/:cartId/coupons

Apply coupon.

```json
{ "code": "SUMMER25" }
```

**Response 200**: full priced cart with discount line.
**Errors**: `COUPON_INVALID` (422), `COUPON_NOT_COMBINABLE` (422), `COUPON_USAGE_EXHAUSTED` (422).

---

## DELETE /carts/:cartId/coupons/:code
Remove applied coupon. Reprice.

---

## POST /carts/:cartId/checkout

Begin checkout: freezes prices, places inventory hold (15 min), returns payment intent.

**Response 200**
```json
{
  "checkoutSessionId":"ck_...",
  "holdId":"inv_hold_...",
  "snapshot": { /* PricedCart */ },
  "paymentIntent": { "id":"pi_...", "clientSecret":"cs_..." },
  "holdExpiresAt":"2026-06-03T18:55:00Z"
}
```

**Errors**: `STOCK_INSUFFICIENT` (409, includes alternates), `PRICE_CHANGED` (409, returns new snapshot).

---

## POST /webhooks/psp
PSP success/failure callbacks (HMAC verified).

---

## POST /carts/merge
Merge guest cart into user cart at login.

```json
{ "guestCookie": "...", "userCartId": "crt_..." }
```

---

## GET /products/:id/price

Get current price (for cart preview, may differ from `unitPrice` in cart snapshot).

```json
{ "productId":"sku_123", "priceMinor": 7999, "currency": "INR" }
```

---

## Validation

- `qty ∈ [0, 50]` per item.
- Up to 100 line items.
- Up to 5 coupons stacked (combinable).
- Coupon code length ≤ 32.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /coupons` | 5 rps per cart |
| `POST /items` | 10 rps per cart |
| `POST /checkout` | 1 rps per cart |
| `GET /carts/{id}` | 30 rps per session |
