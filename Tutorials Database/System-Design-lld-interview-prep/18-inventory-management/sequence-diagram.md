# Inventory Management — Sequence Diagrams

## 1. Reserve for Order

```mermaid
sequenceDiagram
    participant Orders
    participant Inv as InventoryService
    participant DB
    Orders->>Inv: reserve(sku, wh, qty, orderId)
    Inv->>DB: UPDATE inventory SET reserved=reserved+qty, version=version+1 WHERE sku=$1 AND warehouse_id=$2 AND on_hand - reserved >= $3
    alt rowcount=1
      Inv->>DB: INSERT stock_movements (type='RESERVE', external_id=orderId)
      Inv-->>Orders: ok
    else
      Inv-->>Orders: 409 OUT_OF_STOCK
    end
```

## 2. Commit on Ship

```mermaid
sequenceDiagram
    participant WH
    participant Inv
    participant DB
    WH->>Inv: commit(sku, wh, qty, orderId, lotId)
    Inv->>DB: UPDATE inventory SET on_hand=on_hand-qty, reserved=reserved-qty WHERE sku=$ AND warehouse=$
    Inv->>DB: INSERT stock_movements (type='COMMIT', external_id=orderId)
    Inv->>DB: optionally update Lot.qty
```

## 3. Transfer Between Warehouses (Saga)

```mermaid
sequenceDiagram
    participant Coord
    participant SrcWh as Source WH
    participant DstWh as Dest WH
    Coord->>SrcWh: reserve(sku, srcWh, qty, transferId)
    SrcWh-->>Coord: ok
    Coord->>SrcWh: commit (out)
    Coord->>Coord: ship physically
    Coord->>DstWh: receive (in)
    Note over Coord: on failure → compensate: release source reservation
```

## 4. Reorder Point Sweep

```mermaid
sequenceDiagram
    participant Cron
    participant DB
    participant POSvc as PO Service
    loop nightly
      Cron->>DB: SELECT sku, warehouse_id FROM inventory WHERE on_hand + on_order < reorder_point
      DB-->>Cron: candidates
      Cron->>POSvc: create draft PO with reorder_qty
    end
```
