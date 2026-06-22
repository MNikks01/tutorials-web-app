# Airline Reservation — Sequence Diagrams

## 1. Search

```mermaid
sequenceDiagram
    actor User
    participant API
    participant ES as Search Index
    participant Price as PricingStrategy
    User->>API: GET /flights?from=BLR&to=DEL&date=2026-07-04&pax=2
    API->>ES: query by origin/dest/date/class
    ES-->>API: candidate flights
    API->>Price: priceItinerary per candidate
    Price-->>API: priced
    API-->>User: results[]
```

## 2. Hold + Pay + Confirm

```mermaid
sequenceDiagram
    actor U
    participant API
    participant DB
    participant Inv as Inventory
    participant PSP
    U->>API: POST /pnrs/hold {segments, passengers, fareClass, idemKey}
    API->>DB: BEGIN
    loop per segment
      API->>Inv: UPDATE inventory SET held=held+pax WHERE id=$ AND authorized-sold-held>=pax
    end
    alt all OK
      API->>DB: INSERT pnr (HOLD), segments, passengers
      API->>DB: COMMIT
      API-->>U: pnrId, holdExpiresAt
    else fail
      API->>DB: ROLLBACK
      API-->>U: 409 INVENTORY_INSUFFICIENT
    end
    U->>API: POST /pnrs/{id}/pay
    API->>PSP: createIntent
    PSP-->>API: clientSecret
    Note over U,PSP: complete payment
    PSP->>API: webhook payment_succeeded
    API->>DB: BEGIN
    API->>Inv: UPDATE inventory SET held=held-pax, sold=sold+pax
    API->>DB: UPDATE pnr SET status='CONFIRMED'
    API->>DB: COMMIT
```

## 3. Cancel

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Pol as RefundPolicy
    participant Inv
    U->>API: DELETE /pnrs/{id}
    API->>Pol: quote(pnr, now)
    Pol-->>API: refundMinor
    API->>Inv: UPDATE sold -= pax
    API->>API: refund via PSP
    API->>DB: UPDATE pnr CANCELLED
```

## 4. Disruption (Flight Cancelled)

```mermaid
sequenceDiagram
    participant Ops
    participant API
    participant Bus
    Ops->>API: POST /flights/{id}/cancel
    API->>API: mark flightInstance CANCELLED
    API->>Bus: FlightCancelled
    Note over Bus: reaccommodation worker picks up
    Bus->>Bus: for each PNR with this segment → offer next flight or refund
    Bus->>User: notification with options
```
