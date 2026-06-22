# Car Rental — API Design

Base: `https://api.rentals.example.com/v1`.

## GET /rentals/search?pickupLocationId=&from=&to=&category=&dropoffLocationId=

```json
{
  "results":[
    { "categoryId":"cat_suv","name":"Midsize SUV","availability":4,"pricePerDayMinor":350000,"currency":"INR",
      "totalMinor":1750000 }
  ]
}
```

## POST /reservations/hold
- Category mode body: `{ mode:'CATEGORY', locationId, categoryId, pickup, dropoff, dropoffLocationId? }`
- Specific mode body: `{ mode:'SPECIFIC', vehicleId, pickup, dropoff }`

Headers: `Idempotency-Key`. Returns `{ reservationId, totalMinor, holdExpiresAt }` or `409 NOT_AVAILABLE`.

## POST /reservations/:id/pay
Standard PSP intent flow.

## POST /reservations/:id/pickup

```json
{ "vehicleId":"veh_..." , "odometer":12345, "fuelPercent":85, "photos":["s3://..."] }
```

## POST /reservations/:id/dropoff

```json
{ "odometer":12781, "fuelPercent":40, "photos":["s3://..."], "dropoffLocationId":"loc_..." }
```

**Response 200**: `{ extraKmCharge, fuelCharge, damageCharge, lateCharge, totalChargedMinor }`.

## DELETE /reservations/:id
Cancel per policy.

## GET /vehicles/:id
Owner/admin view: status, current location, upcoming reservations.

## Validation
- `dropoff > pickup`.
- Vehicle category matches reservation category.
- Drop-off location is one-way-allowed per category policy.

## Rate Limits
- Search 30 rps/IP; hold 5 rps/user.
