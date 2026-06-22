# Restaurant Ordering — API Design

Base: `https://api.pos.example.com/v1`.

## POST /orders

```json
{
  "restaurantId":"r_..","channel":"DINE_IN","tableId":"t_..",
  "items":[
    { "menuItemId":"mi_..","qty":1,"selectedModifierIds":["mod_..."],"notes":"no onions" }
  ]
}
```

## POST /order-items/:id/ready
KDS bump → status PREPARING/READY.

## POST /order-items/:id/served
Server marks served.

## POST /bills/:id/split

```json
{
  "strategy":"BY_ITEM",
  "portions":[
    { "label":"A","itemIds":["oi_..","oi_.."] },
    { "label":"B","itemIds":["oi_.."] }
  ]
}
```

Strategies: `BY_ITEM`, `BY_AMOUNT`, `EVENLY`.

## POST /bills/:id/pay

```json
{ "billSplitId":"sp_..","method":"CARD","tipMinor":5000 }
```

## GET /tables/:id
Current state, current order, elapsed time since seating.

## POST /tables/:id/seat
Mark occupied; optional party size.

## POST /tables/:id/clean
DIRTY → EMPTY.

## Validation
- Sum of modifier deltas + base price = unit price.
- Split by item: sum item totals = bill subtotal.

## Rate Limits
- 30 rps/restaurant POS device.
