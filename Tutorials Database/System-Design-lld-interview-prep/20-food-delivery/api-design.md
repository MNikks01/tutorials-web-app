# Food Delivery — API Design

Base: `https://api.fooddelivery.example.com/v1`.

## GET /restaurants?lat=&lng=&cuisine=&open=true
Geo-filtered list with menu summary, ETA, rating.

## POST /orders

```json
{
  "restaurantId":"r_..","items":[{"menuItemId":"mi_..","qty":1,"modifiers":[]}],
  "deliveryAddressId":"adr_..","tipMinor":2000,"paymentMethodId":"pm_..",
  "scheduledAt":null
}
```
Headers: `Idempotency-Key`.

**Response 201**: `{ orderId, status:'PLACED', etaMinutes, fareBreakdown }`.

## GET /orders/:id
Full status + tracking summary.

## WebSocket /orders/:id/stream
Live partner location + ETA updates.

## POST /restaurants/:id/orders/:id/accept|reject (restaurant-facing)

## DELIVERY PARTNER ENDPOINTS

- `POST /partner/online`
- `POST /partner/location`
- `POST /jobs/:id/accept`
- `POST /jobs/:id/arrived-restaurant`
- `POST /jobs/:id/picked-up`
- `POST /jobs/:id/delivered { proofPhoto? }`
- `POST /jobs/:id/cancel`

## POST /orders/:id/rating

```json
{ "by":"CUSTOMER","restaurant":5,"partner":4,"comment":"Quick" }
```

## Validation
- Order from same region as customer.
- Delivery address ≤ max radius (10 km).

## Rate Limits
- Order create: 1/min/customer.
- Partner location: 1/4s/partner.
