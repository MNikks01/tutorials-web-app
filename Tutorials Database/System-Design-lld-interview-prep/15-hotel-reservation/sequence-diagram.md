# Hotel Reservation — Sequence Diagrams

## 1. Search

```mermaid
sequenceDiagram
    actor User
    participant API
    participant ES as Search Index
    participant Inv
    participant Price
    User->>API: GET /hotels/search?city=BLR&checkin=...&checkout=...&guests=2
    API->>ES: query properties matching filters
    ES-->>API: candidate property ids
    API->>Inv: bulk availability for (propId, roomType, dateRange)
    Inv-->>API: available counts
    API->>Price: priceItinerary per candidate
    Price-->>API: priced
    API-->>User: results[]
```

## 2. Hold + Pay + Confirm

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Inv
    participant DB
    participant PSP
    U->>API: POST /reservations/hold {property, roomType, ratePlan, checkIn, checkOut, idemKey}
    API->>DB: BEGIN
    loop for each night
      API->>Inv: UPDATE inventory_days SET held=held+1 WHERE date=$ AND avail-sold-held>=1
    end
    alt all nights held
      API->>DB: INSERT reservation HOLD (snapshot)
      API->>DB: COMMIT
      API-->>U: reservationId, holdExpiresAt, totalMinor
    else
      API->>DB: ROLLBACK
      API-->>U: 409 NOT_AVAILABLE
    end
    U->>API: POST /reservations/{id}/pay
    API->>PSP: createIntent
    PSP->>API: webhook payment_succeeded
    API->>Inv: held -> sold for each night
    API->>DB: UPDATE reservation CONFIRMED
```

## 3. Cancel

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Pol as CancellationPolicy
    participant Inv
    U->>API: DELETE /reservations/{id}
    API->>Pol: quote(reservation, now)
    Pol-->>API: refundMinor
    API->>Inv: sold -= 1 for each night
    API->>API: refund via PSP
    API->>DB: UPDATE reservation CANCELLED
```

## 4. Modify Dates

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Inv
    U->>API: PATCH /reservations/{id} {newCheckIn, newCheckOut}
    API->>API: compute released nights and new nights
    API->>Inv: release old nights (sold -= 1)
    API->>Inv: hold new nights (sold += 1)
    alt success
      API->>DB: UPDATE reservation dates
    else any new night unavailable
      API->>API: rollback all
      API-->>U: 409 NOT_AVAILABLE
    end
```
