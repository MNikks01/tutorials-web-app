# Airline Reservation — API Design

Base: `https://api.airline.example.com/v1`.

## GET /flights/search?from=BLR&to=DEL&date=2026-07-04&pax=2&class=Y

```json
{
  "results":[
    {
      "flightInstanceId":"fi_...",
      "flightNumber":"6E-512",
      "from":"BLR","to":"DEL",
      "depUtc":"2026-07-04T03:00:00Z","arrUtc":"2026-07-04T05:50:00Z",
      "fareClasses":[
        { "code":"Y","name":"Economy","fareMinor":549000,"available":4,"refundable":false }
      ]
    }
  ]
}
```

Cached 60s.

## POST /pnrs/hold

```json
{
  "segments":[{"flightInstanceId":"fi_...","fareClass":"Y"}],
  "passengers":[
    {"firstName":"Nikhil","lastName":"M","dob":"1990-01-01","gender":"M"}
  ],
  "contact":{"email":"a@b.com","phone":"+91..."},
  "seatPreferences":["AISLE"]
}
```

Headers: `Idempotency-Key`.

**Response 201**
```json
{
  "pnrId":"PNR12X","status":"HOLD","holdExpiresAt":"...",
  "totalMinor":549000,"currency":"INR",
  "assignedSeats":[{"flightInstanceId":"fi_...","seat":"14C"}]
}
```

**Errors**: `INVENTORY_INSUFFICIENT` (409), `INVALID_PASSENGER` (422), `FLIGHT_DEPARTED` (410).

## POST /pnrs/:id/pay

```json
{"method":"CARD"}
```
**Response 200**: `{"paymentIntentId":"pi_...","clientSecret":"cs_..."}`

## GET /pnrs/:id

```json
{
  "pnrId":"PNR12X",
  "status":"CONFIRMED",
  "segments":[{"flightInstanceId":"fi_...","seat":"14C","fareClass":"Y"}],
  "passengers":[...],
  "ancillaries":[{"type":"BAGGAGE","kg":15,"priceMinor":150000}],
  "totalMinor":699000
}
```

## DELETE /pnrs/:id

```json
{"reason":"Plans changed"}
```
**Response 200**: `{"status":"CANCELLED","refundMinor":274500,"currency":"INR"}`

## POST /pnrs/:id/ancillaries

```json
{"type":"BAGGAGE","kg":15,"segmentId":"seg_...","passengerId":"pax_..."}
```

## POST /pnrs/:id/checkin

```json
{"passengerIds":["pax_..."]}
```
Returns boarding pass URLs.

## Validation

- Pax 1–9 per PNR.
- Passenger names match doc.
- Departure UTC > now + cutoff.

## Rate Limits

| Endpoint | Limit |
|---|---|
| Search | 30 rps/IP (CDN-cached) |
| Hold | 5 rps/user |
| Pay | 1 rps/pnr |
