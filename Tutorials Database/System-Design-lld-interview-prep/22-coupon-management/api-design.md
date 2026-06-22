# Coupon Management — API Design

Base: `https://api.coupons.example.com/v1`.

## POST /coupons (admin)

```json
{
  "code":"SAVE20",
  "type":"PERCENT","value":20,"maxDiscountMinor":50000,
  "minOrderMinor":100000,
  "validFrom":"...","validTo":"...",
  "usageLimit":10000,"perUserLimit":1,
  "combinable":true,"stackOrder":2,
  "rules":[
    { "type":"USER_SEGMENT","segment":"NEW_USER" },
    { "type":"PRODUCT_SCOPE","categories":["electronics"] }
  ]
}
```

## POST /coupons/validate

```json
{
  "code":"SAVE20",
  "userId":"u_..","cart":{ "subtotalMinor":250000,"items":[...] }
}
```
**Response 200**: `{ ok:true, discountMinor:50000, currency:"INR" }` or `{ ok:false, reason:"CAP_EXHAUSTED" }`.

## POST /coupons/redeem (internal, called by OrderSvc)

```json
{ "code":"SAVE20","userId":"u_..","orderId":"ord_..","discountMinor":50000 }
```
**Idempotent**: `(code, orderId)` unique. **Errors**: `EXHAUSTED` (409), `INVALID` (422).

## POST /coupons/:code/reverse (refund flow)
Reverses a redemption.

## GET /coupons/:code (admin)
Returns definition + stats.

## GET /coupons/:code/stats
Redemption volume by time/region/cohort.

## POST /coupons/bulk
CSV upload; returns jobId.

## Validation
- Code: 3–32 alnum.
- For PERCENT: value 1–100.
- For FLAT: value > 0.
- validFrom < validTo.

## Rate Limits
- Validate: 30 rps/user.
- Admin: 10 rps/user.
