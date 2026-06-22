# Stock Trading — API Design

Base: `https://api.broker.example.com/v1`.

## POST /orders

```json
{
  "accountId":"acc_..","symbol":"AAPL","side":"BUY","type":"LIMIT",
  "qty":10,"priceMinor":2000000,"tif":"DAY","venue":"NASDAQ"
}
```
Headers: `Idempotency-Key`.

**Response 201**
```json
{ "orderId":"ord_..","status":"PENDING_NEW","reservedCashMinor":20100000 }
```

**Errors**: `INSUFFICIENT_CASH` (422), `MARKET_CLOSED` (409), `INVALID_PRICE` (400), `COMPLIANCE_BLOCKED` (403).

## DELETE /orders/:id
Cancel.

## PATCH /orders/:id
Modify (price/qty for open orders).

```json
{ "newPriceMinor":1990000, "newQty":8 }
```

## GET /orders?status=&from=&to=
Paginated.

## GET /accounts/:id/positions
```json
{
  "positions":[
    { "symbol":"AAPL","qty":50,"avgCostMinor":1900000,"marketValueMinor":2500000,"unrealizedPnlMinor":600000 }
  ]
}
```

## GET /accounts/:id/cash
```json
{ "currency":"USD","availableMinor":10000000,"pendingMinor":2000000,"totalMinor":12000000 }
```

## POST /accounts/:id/deposit
## POST /accounts/:id/withdraw
Standard, integrate with bank rails.

## Validation
- `qty > 0`, multiple of `lotSize`.
- `priceMinor > 0`, multiple of `tickSize`.
- `tif ∈ DAY|GTC|IOC|FOK`.
- LIMIT requires `priceMinor`; STOP requires `stopPriceMinor`.

## Rate Limits
- 10 rps per account.
- Institutional clients get dedicated quotas.

## Idempotency
- Client-generated UUID required.
- `(idempotency_key, account_id)` UNIQUE in DB.
