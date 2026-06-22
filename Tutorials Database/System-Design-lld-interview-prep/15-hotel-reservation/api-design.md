# Hotel Reservation — API Design

Base: `https://api.hotels.example.com/v1`.

## GET /hotels/search?lat=&lng=&checkin=&checkout=&guests=&amenities=

```json
{
  "results":[
    {
      "propertyId":"prop_...","name":"Aurora Inn","stars":4,"rating":4.6,
      "ratePlans":[
        { "ratePlanId":"rp_...","name":"Standard King","totalMinor":1240000,"perNightMinor":620000,"currency":"INR",
          "refundable":true,"availabilityCount":3 }
      ]
    }
  ]
}
```

## POST /reservations/hold

```json
{
  "propertyId":"prop_...","roomTypeId":"rt_...","ratePlanId":"rp_...",
  "checkIn":"2026-07-15","checkOut":"2026-07-17","guests":2,
  "guestProfile":{"firstName":"...","lastName":"...","email":"..."}
}
```

Headers: `Idempotency-Key`.

**Response 201**: `{ reservationId, status:'HOLD', holdExpiresAt, totalMinor, currency }`

**Errors**: `NOT_AVAILABLE` (409), `INVALID_DATES` (400), `RATE_PLAN_CHANGED` (409).

## POST /reservations/:id/pay
Same shape as other booking systems.

## GET /reservations/:id
Returns full reservation with snapshot, status, cancellation quote.

## DELETE /reservations/:id

```json
{"reason":"Plans changed"}
```
**Response 200**: `{ refundMinor, currency, status:'CANCELLED' }`

## PATCH /reservations/:id
Modify check-in/out (within property modification policy).

## Validation
- `checkOut > checkIn`, max 30 nights.
- `guests <= roomType.capacity`.
- Booking ≥ today.

## Rate Limits
- Search 30 rps/IP (CDN-cached).
- Hold 5 rps/user.
