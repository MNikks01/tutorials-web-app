# Parking Lot — Sequence Diagrams

## 1. Entry Flow

```mermaid
sequenceDiagram
    actor Driver
    participant Gate as EntryGate
    participant Svc as ParkingLotService
    participant Alloc as AllocationStrategy
    participant DB as Postgres
    participant Bus as EventBus
    participant Board as DisplayBoard

    Driver->>Gate: Press button
    Gate->>Svc: issueTicket(vehicle)
    Svc->>Alloc: findSpot(vehicleType)
    Alloc->>DB: SELECT spot FOR UPDATE SKIP LOCKED
    DB-->>Alloc: candidate spot
    Alloc->>DB: UPDATE status='RESERVED' WHERE id=? AND status='AVAILABLE'
    DB-->>Alloc: 1 row updated
    Alloc-->>Svc: spot
    Svc->>DB: INSERT ticket
    Svc-->>Gate: ticket
    Gate->>Driver: print ticket, open gate
    Svc->>Bus: publish SpotAvailabilityChanged
    Bus->>Board: update
```

### Notes

- `SELECT ... FOR UPDATE SKIP LOCKED` lets two concurrent gates each grab a different candidate spot without blocking each other.
- The CAS `UPDATE WHERE status='AVAILABLE'` is the actual race protection. If it returns 0 rows, the strategy retries with the next candidate.
- The reservation is committed before `INSERT ticket` so a crash between them leaves the spot reserved (will time out and recycle).

## 2. Exit Flow

```mermaid
sequenceDiagram
    actor Driver
    participant Gate as ExitGate
    participant Svc as ParkingLotService
    participant Price as PricingStrategy
    participant PSP as PaymentProvider
    participant DB as Postgres
    participant Bus as EventBus
    participant Board as DisplayBoard

    Driver->>Gate: Scan ticket
    Gate->>Svc: lookupTicket(ticketId)
    Svc->>DB: SELECT ticket
    DB-->>Svc: ticket (ACTIVE)
    Svc->>Price: computeFee(ticket)
    Price-->>Svc: amount
    Svc-->>Gate: amount
    Gate->>Driver: show amount, accept payment
    Driver->>Gate: pay
    Gate->>PSP: charge(amount)
    PSP-->>Gate: paymentId
    Gate->>Svc: confirmExit(ticketId, paymentId)
    Svc->>DB: BEGIN
    Svc->>DB: UPDATE ticket SET status='PAID', exitAt=now
    Svc->>DB: UPDATE spot SET status='AVAILABLE', vehicle=null
    Svc->>DB: INSERT payment
    Svc->>DB: COMMIT
    Svc->>Bus: publish SpotAvailabilityChanged
    Bus->>Board: update
    Svc-->>Gate: receipt
    Gate->>Driver: open gate, print receipt
```

### Notes

- Fee is computed **before** payment so the driver sees the amount.
- All three writes (ticket status, spot release, payment record) are in one transaction. If the DB fails, the gate stays closed and a retry path runs.
- If the PSP succeeds but the DB write fails, an idempotent retry from the gate re-runs `confirmExit` with the same `paymentId`; the service detects the existing payment and completes the workflow.

## 3. Reservation Expiry (Background)

```mermaid
sequenceDiagram
    participant Cron as ReservationSweeper
    participant DB as Postgres
    participant Bus as EventBus

    loop every 30s
        Cron->>DB: UPDATE spots SET status='AVAILABLE' WHERE status='RESERVED' AND reservedAt < now-60s
        DB-->>Cron: N rows
        Cron->>Bus: publish SpotAvailabilityChanged x N
    end
```

### Notes

- 60-second TTL is conservative — typical entry takes < 10 s.
- If the gate confirms after the TTL but before the sweeper runs, the confirm fails with `RESERVATION_EXPIRED`. The gate re-allocates a different spot.

## 4. Lost Ticket Flow

```mermaid
sequenceDiagram
    actor Driver
    participant Op as Operator
    participant Svc as ParkingLotService
    participant DB as Postgres

    Driver->>Op: I lost my ticket
    Op->>Svc: findActiveTicketByPlate(plate)
    Svc->>DB: SELECT ticket WHERE plate=? AND status='ACTIVE'
    DB-->>Svc: ticket OR null
    alt ticket found
        Svc-->>Op: ticket details
        Op->>Svc: chargeLostPenalty(ticketId, paymentInfo)
        Svc->>DB: UPDATE ticket SET status='LOST_PAID'
        Svc->>DB: UPDATE spot SET status='AVAILABLE'
    else not found
        Svc-->>Op: NOT_FOUND
        Op->>Driver: walk-around inspection required
    end
```

### Notes

- Plate-based lookup is the secondary identifier. If the plate is unreadable, the operator falls back to a physical inspection workflow (out of scope here).

## 5. Display Board Update

```mermaid
sequenceDiagram
    participant Bus as EventBus
    participant Board as DisplayBoard
    participant Redis
    participant Browser

    Bus->>Board: SpotAvailabilityChanged(floorId, type, delta)
    Board->>Redis: INCRBY counts:{floorId}:{type} delta
    Board->>Browser: WebSocket push {floorId, type, newCount}
```

### Notes

- Counts are kept in Redis and incremented atomically. Reads bypass Postgres entirely.
- The browser-facing layer is a thin WebSocket fan-out.
