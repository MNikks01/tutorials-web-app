# Movie Ticket Booking — API Design

Base URL: `https://api.movies.example.com/v1`
Auth: Bearer JWT.
Mutating endpoints require `Idempotency-Key`.

---

## GET /cities
Returns supported cities. Cached at CDN edge (1 h).

```json
[{ "id": "city_blr", "name": "Bengaluru" }]
```

---

## GET /cities/:cityId/cinemas?movieId=...&date=YYYY-MM-DD

```json
[{
  "cinemaId": "cin_pvr_phoenix",
  "name": "PVR Phoenix",
  "shows": [
    { "showId": "shw_01H...", "screenName": "Audi 3", "startAt": "2026-06-03T19:30Z", "availableCount": 142 }
  ]
}]
```

---

## GET /shows/:showId/seats

Returns the seat layout with status. Heavily cached (1-s TTL).

```json
{
  "showId": "shw_01H...",
  "movie": { "id": "...", "name": "Dune Part 3" },
  "screen": { "rows": 12, "cols": 18 },
  "seats": [
    { "id": "ss_A1", "row": "A", "number": 1, "category": "REGULAR", "status": "AVAILABLE", "price": 350 },
    { "id": "ss_A2", "row": "A", "number": 2, "category": "REGULAR", "status": "BOOKED", "price": 350 }
  ]
}
```

---

## POST /bookings/hold

Hold seats for 10 minutes.

**Request**
```json
{ "showId": "shw_...", "seatIds": ["ss_A1","ss_A2"], "promoCode": "SUMMER25" }
```

**Headers**: `Idempotency-Key: ...`

**Response 201**
```json
{
  "bookingId": "bkg_01H...",
  "status": "PENDING_PAYMENT",
  "holdExpiresAt": "2026-06-03T19:21:00Z",
  "amount": { "subtotal": 700, "discount": 175, "tax": 53, "total": 578, "currency": "INR" }
}
```

**Errors**
| Code | HTTP | When |
|---|---|---|
| `SEAT_TAKEN` | 409 | One or more seats not AVAILABLE |
| `SHOW_NOT_OPEN` | 410 | Show already started |
| `PROMO_INVALID` | 422 | Promo code rejected |
| `MAX_SEATS_EXCEEDED` | 422 | > 10 seats per booking |

**Validation**: `seatIds.length` ∈ [1, 10]; all seatIds must belong to `showId`.

---

## POST /bookings/:bookingId/pay

Initialize payment.

**Request**
```json
{ "method": "CARD" }
```

**Response 200**
```json
{ "paymentIntentId": "pi_...", "clientSecret": "cs_...", "expiresAt": "..." }
```

User completes payment in PSP SDK; PSP webhook calls `/webhooks/psp` to confirm.

---

## POST /webhooks/psp

PSP callback. Signed with HMAC; verified before processing.

```json
{ "type": "payment_succeeded", "data": { "paymentIntentId": "pi_...", "amount": 578 } }
```

Idempotent — replays detected via the unique PSP event id.

---

## GET /bookings/:bookingId

```json
{
  "id": "bkg_...",
  "status": "CONFIRMED",
  "show": { "id": "shw_...", "movie": "Dune Part 3", "startAt": "..." },
  "seats": ["A1", "A2"],
  "amount": { "total": 578, "currency": "INR" },
  "ticket": { "qrUrl": "...", "ticketId": "tkt_..." }
}
```

---

## POST /bookings/:bookingId/cancel

```json
{ "reason": "Plans changed" }
```

**Response 200**
```json
{
  "status": "CANCELLED",
  "refund": { "amount": 433, "method": "ORIGINAL", "etaDays": 5 }
}
```

**Errors**: `BOOKING_NOT_CANCELLABLE` (409), `OUTSIDE_CANCEL_WINDOW` (422).

---

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /bookings/hold` | 5 rps per user |
| `GET /shows/:id/seats` | 30 rps per session (cached) |
| All others | 10 rps per user |

## Idempotency

- `Idempotency-Key` required on all `POST` mutations.
- Server stores `(key, userId) → response` for 24 h.
- Replay returns identical response.

## Versioning

- URI: `/v1/...`. Breaking changes → `/v2`.
- Field deprecation: `Deprecation: true` response header with `Sunset` date.
