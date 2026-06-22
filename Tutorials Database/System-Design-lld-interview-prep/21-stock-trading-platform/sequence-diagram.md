# Stock Trading — Sequence Diagrams

## 1. Place Order

```mermaid
sequenceDiagram
    actor Trader
    participant API
    participant Risk
    participant Route as SmartOrderRouter
    participant Venue as NSE/NASDAQ
    participant DB

    Trader->>API: POST /orders {symbol, side, type, qty, price}
    API->>DB: idempotency check
    API->>Risk: check(order, account)
    Risk->>DB: SELECT cash; SELECT position
    Risk-->>API: APPROVE/REJECT
    alt approve
      API->>DB: BEGIN
      API->>DB: UPDATE cash SET available -= reserve WHERE >=reserve
      API->>DB: INSERT order PENDING_NEW
      API->>DB: COMMIT
      API->>Route: route(order)
      Route-->>API: venue
      API->>Venue: placeOrder
      Venue-->>API: venueOrderId
      API->>DB: UPDATE order SET venue_id=$, status='NEW'
      API-->>Trader: orderId, NEW
    else reject
      API-->>Trader: 422 REJECTED
    end
```

## 2. Fill Ingestion

```mermaid
sequenceDiagram
    participant Venue
    participant API as FillIngestor
    participant DB
    participant Bus
    Venue->>API: fill {venueOrderId, qty, price, venueFillId}
    API->>DB: INSERT fill ON CONFLICT (venue_fill_id) DO NOTHING
    alt new fill
      API->>DB: BEGIN
      API->>DB: UPDATE order SET filled_qty += qty
      API->>DB: ledger: debit cash, credit security_account (BUY)
      API->>DB: INSERT trade (status='PENDING_SETTLEMENT', settles_at=T+1)
      API->>DB: COMMIT
      API->>Bus: FillExecuted
    else duplicate
      Note over API: ignore
    end
```

## 3. Cancel

```mermaid
sequenceDiagram
    actor Trader
    participant API
    participant Venue
    Trader->>API: DELETE /orders/{id}
    API->>Venue: cancel(venueOrderId)
    Venue-->>API: ack (or reject if fully filled)
    API->>DB: UPDATE order CANCELLED
    API->>DB: release remaining cash reservation
    API-->>Trader: ok
```

## 4. Settlement

```mermaid
sequenceDiagram
    participant Cron
    participant DB
    loop end of day
      Cron->>DB: SELECT trades WHERE status='PENDING_SETTLEMENT' AND settles_at <= now()
      DB-->>Cron: list
      Cron->>DB: UPDATE trades SET status='SETTLED'
      Cron->>DB: cash.pending -> available; security.pending -> available
    end
```
