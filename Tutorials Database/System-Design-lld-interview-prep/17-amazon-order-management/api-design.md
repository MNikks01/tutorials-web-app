# Order Management — API Design

Base: `https://api.orders.example.com/v1`.

## POST /orders

```json
{
  "cartId":"crt_...","paymentId":"pay_...",
  "shippingAddress":{...},"billingAddress":{...}
}
```
Headers: `Idempotency-Key`.
**Response 201**: `{ orderId, status:'PLACED', shipments:[...] }`.

## GET /orders/:id

```json
{
  "id":"ord_...",
  "status":"SHIPPED",
  "placedAt":"...",
  "lines":[{"sku":"sku_1","qty":2,"unitPriceMinor":50000}],
  "shipments":[
    { "id":"shp_...","status":"OUT_FOR_DELIVERY","carrier":"FedEx","trackingNumber":"1234",
      "estimatedDeliveryAt":"2026-06-08T12:00Z","lines":[{"sku":"sku_1","qty":2}] }
  ],
  "totalMinor":100000,"currency":"INR"
}
```

## GET /orders/:id/tracking
Aggregated tracking events across shipments.

## POST /orders/:id/cancel
Cancels eligible (not yet shipped) shipments; refund initiated for cancelled lines.

## POST /orders/:id/returns

```json
{ "lines":[{"sku":"sku_1","qty":1}], "reason":"Item not as described" }
```
**Response 201**: `{ returnId, rmaUrl }`.

## Shipment endpoints (warehouse-facing)

- `POST /shipments/:id/picked`
- `POST /shipments/:id/packed`
- `POST /shipments/:id/handed-off { carrier, trackingNumber }`

## Carrier webhook

`POST /webhooks/carriers/:carrier` — HMAC-signed; tracking events.

## Validation
- Order creation requires successful payment.
- Cancellation only before HANDED_TO_CARRIER.
- Returns only after DELIVERED, within return window per category.

## Rate Limits
- `GET /orders/:id` 30 rps/customer.
- Carrier webhooks: per-carrier limits per contract.
