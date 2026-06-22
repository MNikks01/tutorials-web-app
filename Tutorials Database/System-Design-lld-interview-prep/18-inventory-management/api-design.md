# Inventory Management — API Design

Base: `https://api.inventory.example.com/v1`.

## GET /inventory?sku=&warehouseId=

```json
{ "sku":"sku_1","warehouseId":"wh_blr","onHand":120,"reserved":15,"available":105 }
```

## POST /movements/receive

```json
{ "sku":"sku_1","warehouseId":"wh_blr","qty":50,"lotId":"lot_..","externalId":"po_..." }
```

## POST /movements/reserve

```json
{ "sku":"sku_1","warehouseId":"wh_blr","qty":2,"externalId":"ord_..." }
```
**Errors**: `OUT_OF_STOCK` (409, includes `available` so caller can decide).

## POST /movements/commit

```json
{ "sku":"sku_1","warehouseId":"wh_blr","qty":2,"externalId":"ord_..." }
```

## POST /movements/release
Mirror of reserve; returns reserved → available.

## POST /movements/transfer

```json
{ "sku":"sku_1","fromWarehouseId":"wh_blr","toWarehouseId":"wh_del","qty":10,"externalId":"trf_..." }
```

## POST /movements/adjust

```json
{ "sku":"sku_1","warehouseId":"wh_blr","delta":-3,"reason":"DAMAGED","approverUserId":"u_..." }
```

## GET /reorder-suggestions
Lists draft POs from nightly sweep.

## GET /movements?sku=&warehouseId=&from=&to=
Paginated movement log.

## Validation
- All `qty` > 0.
- Adjustments require approver role.
- Transfer requires both warehouses active.

## Idempotency
- `external_id` is the dedup key; same `external_id` returns the original movement.
