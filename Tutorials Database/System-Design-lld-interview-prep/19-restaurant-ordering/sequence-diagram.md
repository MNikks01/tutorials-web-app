# Restaurant Ordering — Sequence Diagrams

## 1. Place Order

```mermaid
sequenceDiagram
    actor Server
    participant POS
    participant API
    participant KDS as Kitchen Display
    Server->>POS: select items, modifiers
    POS->>API: POST /orders {tableId, items}
    API->>API: INSERT order + items
    API->>KDS: push items per station via WS
    API-->>POS: orderId
```

## 2. KDS Bump

```mermaid
sequenceDiagram
    participant Cook
    participant KDS
    participant API
    participant Bus
    Cook->>KDS: tap "Done"
    KDS->>API: POST /order-items/{id}/ready
    API->>API: UPDATE order_item SET status='READY'
    API->>Bus: ItemReady
    Bus->>POS: notify server
```

## 3. Split Bill By Item

```mermaid
sequenceDiagram
    actor Guests
    participant POS
    participant API
    Guests->>POS: choose split by-item
    POS->>API: POST /bills/{id}/split {portions:[{guestLabel:'A', itemIds:[..]}, {guestLabel:'B', itemIds:[..]}]}
    API->>API: validate sum of items = bill subtotal
    API->>API: create BillSplits
    API-->>POS: splits[]
```

## 4. Offline POS Sync

```mermaid
sequenceDiagram
    participant Local as Local POS
    participant API
    Note over Local: offline → write to local SQLite with ULID
    Note over Local: comes back online
    Local->>API: POST /sync {events:[order_created, item_added, ...]}
    API->>API: apply in order; idempotent by ULID
    API-->>Local: acks
```
