# Parking Lot — API Design

Base URL: `https://api.parking.example.com/v1`
Auth: `X-Gate-Key: <api key>` for gate endpoints; `Authorization: Bearer <token>` for operator/admin endpoints.
All mutating endpoints require `Idempotency-Key: <uuid>`.

Error envelope:
```json
{ "error": { "code": "STRING_CONSTANT", "message": "Human readable", "details": { } } }
```

---

## POST /tickets

Issue a ticket on vehicle entry.

**Request**
```json
{
  "lotId": "lot_abc",
  "gateId": "gate_in_3",
  "vehicle": {
    "licensePlate": "MH12AB1234",
    "vehicleType": "CAR"
  },
  "vehicleTypeOverride": null
}
```

**Headers**
```
X-Gate-Key: ...
Idempotency-Key: 9b3...
```

**Response 201**
```json
{
  "ticketId": "tkt_01H...",
  "spot": { "spotId": "F2-COMP-014", "floorNumber": 2, "spotType": "COMPACT" },
  "entryAt": "2026-06-03T10:14:22Z",
  "estimatedRate": { "amount": 40, "currency": "INR", "unit": "PER_HOUR" }
}
```

**Errors**
| Code | HTTP | Meaning |
|---|---|---|
| `LOT_FULL` | 409 | No compatible spot available for this vehicle type. |
| `INVALID_VEHICLE_TYPE` | 400 | Unknown `vehicleType`. |
| `GATE_NOT_FOUND` | 404 | `gateId` unknown for this lot. |
| `RATE_LIMITED` | 429 | More than 10 issuances/second from this gate. |

**Validation**
- `licensePlate` is required, 6–10 chars, uppercase alphanumeric.
- `vehicleType` ∈ `MOTORCYCLE | CAR | TRUCK | EV`.

---

## GET /tickets/:ticketId

Look up an active ticket (used by the exit gate).

**Response 200**
```json
{
  "ticketId": "tkt_01H...",
  "status": "ACTIVE",
  "vehicle": { "licensePlate": "MH12AB1234", "vehicleType": "CAR" },
  "spot": { "spotId": "F2-COMP-014", "spotType": "COMPACT" },
  "entryAt": "2026-06-03T10:14:22Z",
  "currentDurationMinutes": 132,
  "currentFee": { "amount": 120, "currency": "INR" }
}
```

**Errors**
| Code | HTTP |
|---|---|
| `TICKET_NOT_FOUND` | 404 |
| `TICKET_NOT_ACTIVE` | 409 — already paid or cancelled |

---

## POST /tickets/:ticketId/quote

Quote the exit fee without committing. Useful before payment.

**Request**
```json
{ "asOf": "2026-06-03T12:26:00Z" }
```

**Response 200**
```json
{
  "ticketId": "tkt_01H...",
  "durationMinutes": 132,
  "durationHoursBilled": 3,
  "fee": { "amount": 120, "currency": "INR" },
  "breakdown": [
    { "label": "Base hours (3 × ₹40)", "amount": 120 }
  ]
}
```

---

## POST /tickets/:ticketId/exit

Confirm exit after payment is captured.

**Request**
```json
{
  "gateId": "gate_out_1",
  "payment": {
    "method": "CARD",
    "amount": 120,
    "currency": "INR",
    "providerPaymentId": "pi_..."
  }
}
```

**Headers**
```
X-Gate-Key: ...
Idempotency-Key: a07...
```

**Response 200**
```json
{
  "ticketId": "tkt_01H...",
  "status": "PAID",
  "exitAt": "2026-06-03T12:26:55Z",
  "receiptUrl": "https://.../receipts/tkt_01H..."
}
```

**Errors**
| Code | HTTP |
|---|---|
| `TICKET_NOT_FOUND` | 404 |
| `TICKET_ALREADY_PAID` | 409 |
| `PAYMENT_AMOUNT_MISMATCH` | 422 — `payment.amount` ≠ computed fee |
| `RESERVATION_EXPIRED` | 410 (entry path only) |

---

## POST /tickets/lookup

Operator-only: find an active ticket by plate (lost-ticket flow).

**Request**
```json
{ "licensePlate": "MH12AB1234" }
```

**Response 200**
```json
{ "ticket": { "ticketId": "tkt_...", "spot": {...}, "entryAt": "..." } }
```

---

## POST /tickets/:ticketId/lost-penalty

Operator-only: charge the lost-ticket flat penalty and release the spot.

**Request**
```json
{ "payment": { "method": "CASH", "amount": 500, "currency": "INR" } }
```

**Response 200**
```json
{ "ticketId": "tkt_...", "status": "LOST_PAID" }
```

---

## GET /lots/:lotId/availability

Public, cached. Used by display boards and mobile apps.

**Response 200**
```json
{
  "lotId": "lot_abc",
  "asOf": "2026-06-03T12:27:00Z",
  "totals": {
    "MOTORCYCLE": { "available": 38, "total": 60 },
    "COMPACT":    { "available": 124, "total": 320 },
    "LARGE":      { "available": 12, "total": 80 },
    "ELECTRIC":   { "available": 5, "total": 20 }
  },
  "floors": [
    { "floorNumber": 1, "available": 42 },
    { "floorNumber": 2, "available": 70 }
  ]
}
```

**Cache:** `Cache-Control: max-age=2, stale-while-revalidate=30`. Counts are stored in Redis; this endpoint just reads from the cache.

---

## WebSocket: /lots/:lotId/stream

Live availability stream.

**Event**
```json
{
  "type": "SPOT_AVAILABILITY_CHANGED",
  "lotId": "lot_abc",
  "floorNumber": 2,
  "spotType": "COMPACT",
  "delta": -1,
  "newCount": 123
}
```

---

## Idempotency Semantics

- `Idempotency-Key` is required on `POST /tickets`, `POST /tickets/:id/exit`, and lost-penalty.
- Server stores `(idempotencyKey, gateId) → response` for 24 h.
- A second call with the same key returns the **original** response, even if the request body differs (with a 409 if bodies differ — protects against client bugs).

## Versioning

- URI versioning: `/v1/...`
- Backwards-incompatible changes go to `/v2`. v1 is supported in parallel for at least 12 months.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /tickets`, `POST /tickets/:id/exit` | 10 rps per gate |
| `GET /lots/:id/availability` | 100 rps per IP (CDN-edge cached anyway) |
| `POST /tickets/lookup` | 5 rps per operator session |
