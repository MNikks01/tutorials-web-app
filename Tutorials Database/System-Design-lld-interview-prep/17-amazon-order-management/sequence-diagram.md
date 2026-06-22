# Order Management — Sequence Diagrams

## 1. Place Order

```mermaid
sequenceDiagram
    actor U
    participant Cart
    participant API as OrderService
    participant Opt as FulfillmentOptimizer
    participant Inv
    participant Bus as Kafka
    U->>Cart: pay → success
    Cart->>API: createOrder(cart, payment)
    API->>Opt: allocate(lines, address)
    Opt-->>API: allocations[] per warehouse
    loop per allocation
      API->>Inv: UPDATE inventory SET allocated += qty WHERE sku=$ AND wh=$ AND available >= qty
    end
    API->>API: group allocations into Shipments
    API->>API: INSERT order + lines + shipments + allocations
    API->>Bus: OrderPlaced
    API-->>U: order confirmation
```

## 2. Shipment Progression

```mermaid
sequenceDiagram
    participant WH as Warehouse System
    participant API
    participant Bus
    WH->>API: POST /shipments/{id}/picked
    API->>API: shipment.status = PICKED
    API->>Bus: ShipmentStatusChanged
    WH->>API: POST /shipments/{id}/packed
    WH->>API: POST /shipments/{id}/handed-off {carrier, trackingNumber}
    API->>API: shipment.status = HANDED_TO_CARRIER
    API->>Bus: ShipmentHandedOff
```

## 3. Carrier Tracking Webhook

```mermaid
sequenceDiagram
    participant Carrier
    participant API
    participant Bus
    Carrier->>API: webhook tracking update {trackingNumber, event:'OUT_FOR_DELIVERY', ts}
    API->>API: verify HMAC
    API->>API: INSERT tracking_events (idempotent by external_id)
    API->>API: update shipment.status if event maps to status
    API->>Bus: TrackingUpdated → push notification
```

## 4. Return + Refund

```mermaid
sequenceDiagram
    actor U
    participant API
    participant WH
    participant Wallet
    U->>API: POST /orders/{id}/returns {lines, reason}
    API->>API: INSERT return_request, generate RMA label
    API-->>U: label
    Note over U: ships back
    WH->>API: POST /returns/{id}/received
    API->>API: inspect outcome
    API->>Wallet: refund(originalPayment, amount)
    API->>API: restore inventory; update order.status = REFUNDED for that line
```
