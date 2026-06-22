# Movie Ticket Booking — Sequence Diagrams

## 1. Hold → Pay → Confirm (Happy Path)

```mermaid
sequenceDiagram
    actor User
    participant API as BookingService
    participant Lock as SeatLock (Redis or DB)
    participant DB as Postgres
    participant PSP as PaymentGateway
    participant Bus as EventBus

    User->>API: POST /bookings/hold {showId, seatIds[]}
    API->>Lock: tryLock(showSeatIds, userId, ttl=10m)
    Lock-->>API: OK
    API->>DB: BEGIN; UPDATE show_seats SET status='HELD' WHERE id=ANY($) AND status='AVAILABLE'
    DB-->>API: rowcount = N
    alt all seats held
        API->>DB: INSERT booking(status='PENDING_PAYMENT', holdExpiresAt=now+10m)
        API->>DB: COMMIT
        API-->>User: bookingId, holdExpiresAt
    else partial
        API->>DB: ROLLBACK
        API->>Lock: release
        API-->>User: 409 SEAT_TAKEN
    end

    User->>API: POST /bookings/{id}/pay {paymentMethod}
    API->>PSP: createIntent(amount)
    PSP-->>API: paymentIntentId, clientSecret
    API-->>User: clientSecret
    User->>PSP: pay using clientSecret
    PSP-->>User: success
    PSP->>API: webhook payment_succeeded
    API->>DB: BEGIN
    API->>DB: UPDATE show_seats SET status='BOOKED' WHERE booking_id=$
    API->>DB: UPDATE booking SET status='CONFIRMED'
    API->>DB: INSERT ticket
    API->>DB: COMMIT
    API->>Bus: publish BookingConfirmed
    Bus-->>User: SMS + email + QR
```

## 2. Concurrent Hold (Two Users, Same Seat)

```mermaid
sequenceDiagram
    actor U1
    actor U2
    participant API
    participant DB

    par
        U1->>API: hold seats[A1]
    and
        U2->>API: hold seats[A1]
    end
    API->>DB: UPDATE show_seats SET status='HELD', held_by=U1 WHERE id=A1 AND status='AVAILABLE'
    DB-->>API: rowcount=1 (U1)
    API->>DB: UPDATE show_seats SET status='HELD', held_by=U2 WHERE id=A1 AND status='AVAILABLE'
    DB-->>API: rowcount=0 (U2)
    API-->>U1: 200 held
    API-->>U2: 409 SEAT_TAKEN
```

## 3. Hold Expiry (Background Job)

```mermaid
sequenceDiagram
    participant Cron as HoldSweeper
    participant DB
    participant Bus

    loop every 30s
        Cron->>DB: UPDATE show_seats SET status='AVAILABLE', held_by=NULL WHERE status='HELD' AND hold_expires_at < now()
        DB-->>Cron: N rows
        Cron->>DB: UPDATE bookings SET status='EXPIRED' WHERE status='PENDING_PAYMENT' AND hold_expires_at < now()
        Cron->>Bus: BookingExpired x N
    end
```

## 4. Payment Failure

```mermaid
sequenceDiagram
    participant PSP
    participant API
    participant DB
    participant Bus

    PSP->>API: webhook payment_failed
    API->>DB: BEGIN
    API->>DB: UPDATE bookings SET status='FAILED' WHERE id=$ AND status='PENDING_PAYMENT'
    API->>DB: UPDATE show_seats SET status='AVAILABLE' WHERE booking_id=$
    API->>DB: COMMIT
    API->>Bus: BookingFailed
```

## 5. Cancellation (Within Policy)

```mermaid
sequenceDiagram
    actor User
    participant API
    participant Policy as CancellationPolicy
    participant DB
    participant PSP

    User->>API: POST /bookings/{id}/cancel
    API->>Policy: refundPercent(show.startAt, now)
    Policy-->>API: 75%
    API->>PSP: refund(paymentId, amount * 0.75)
    PSP-->>API: refundId
    API->>DB: UPDATE bookings SET status='CANCELLED'
    API->>DB: UPDATE show_seats SET status='AVAILABLE'
    API-->>User: refundAmount
```
