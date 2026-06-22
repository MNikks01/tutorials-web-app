# Train — Sequence

## Booking

```mermaid
sequenceDiagram
    actor U
    participant API
    participant DB
    U->>API: POST /bookings {train, date, class, pax}
    API->>DB: BEGIN
    API->>DB: UPDATE inventory SET confirmed=confirmed+pax WHERE confirmed<authorized
    alt success
      API->>DB: INSERT booking CONFIRMED
    else inventory full
      API->>DB: INSERT booking WL with position=count+1
    end
    API->>DB: COMMIT
```

## Cancellation → Promotion

```mermaid
sequenceDiagram
    actor U
    participant API
    participant DB
    U->>API: cancel(PNR)
    API->>DB: UPDATE booking status=CANCELLED; decrement confirmed
    API->>DB: SELECT WL #1
    API->>DB: UPDATE that booking status=CONFIRMED; increment confirmed
    API->>DB: shift WL positions
```
