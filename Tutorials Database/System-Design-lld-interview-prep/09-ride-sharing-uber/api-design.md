# Ride Sharing — API Design

Base URL: `https://api.ride.example.com/v1`
Auth: Bearer JWT.
Mutations require `Idempotency-Key`.

---

## POST /rides

Request a ride.

```json
{
  "pickup": { "lat":12.97, "lng":77.59, "address":"MG Road" },
  "drop":   { "lat":12.92, "lng":77.69, "address":"HSR" },
  "vehicleType":"SEDAN"
}
```

Headers: `Idempotency-Key`.

**Response 201**
```json
{
  "rideId":"ride_...",
  "status":"REQUESTED",
  "fareEstimate":{ "minMinor":18000, "maxMinor":22000, "currency":"INR", "surgeMultiplier":1.2 },
  "matchTimeoutSeconds": 60
}
```

**Errors**: `NO_DRIVER_NEARBY` (503 with retry hint), `INVALID_LOCATION` (400), `OUTSTANDING_RIDE` (409 — rider already in active ride).

---

## GET /rides/:rideId

```json
{
  "id":"ride_...",
  "status":"MATCHED",
  "driver":{ "id":"drv_...","name":"Suresh","rating":4.92,"plate":"KA-01-AB-1234" },
  "vehicle":{ "model":"Honda Amaze","color":"white" },
  "etaSeconds": 240,
  "polyline":"…"
}
```

---

## POST /rides/:rideId/cancel

```json
{ "reason":"Plans changed" }
```

**Response 200**
```json
{ "status":"CANCELLED", "feeMinor": 5000, "currency":"INR" }
```

---

## DRIVER ENDPOINTS

### POST /driver/online
```json
{ "vehicleId":"veh_...", "location":{ "lat":..., "lng":... } }
```

### POST /driver/offline

### POST /driver/locations
```json
{ "lat":..., "lng":..., "heading":78, "ts":"..." }
```

Returns 202; written to Kafka.

### POST /rides/:rideId/accept

```json
{ "driverId":"drv_..." }
```

**Errors**: `OFFER_EXPIRED` (410), `ALREADY_ASSIGNED` (409).

### POST /rides/:rideId/arrived

### POST /rides/:rideId/start

### POST /rides/:rideId/complete

```json
{ "endLocation":{ "lat":...,"lng":... }, "distanceKm": 8.2, "durationMinutes": 22 }
```

**Response 200**
```json
{ "status":"COMPLETED", "fareMinor":18500, "paymentId":"pay_..." }
```

---

## POST /rides/:rideId/rating

```json
{ "by":"RIDER","value":5,"comment":"Great ride" }
```

---

## GET /rides/:rideId/quote?pickup=...&drop=...&vehicleType=SEDAN

Public fare estimate.

```json
{ "minMinor":18000, "maxMinor":22000, "surgeMultiplier":1.2, "etaSecondsToPickup": 180 }
```

---

## WebSocket /rides/:rideId/stream

Live updates.
```json
{ "type":"DRIVER_LOCATION","lat":...,"lng":...,"etaSeconds":120 }
{ "type":"STATE_CHANGED","status":"ARRIVED" }
```

---

## Validation

- Coordinates within service region polygon.
- Drop != pickup.
- VehicleType in supported list per region.
- Driver state transitions enforced server-side.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /rides` | 1/min/rider |
| `POST /driver/locations` | 1/4s/driver |
| `GET /quote` | 30 rps/IP |

## Idempotency

All mutating endpoints use `Idempotency-Key` (UUID). Storage 24h.

## Versioning

URI versioning. v1 supported ≥ 24 months after v2.
