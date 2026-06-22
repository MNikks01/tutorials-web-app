# Car Rental — Sequence Diagrams

## 1. Search

```mermaid
sequenceDiagram
    actor U
    participant API
    participant ES as Index
    participant Inv
    U->>API: GET /rentals/search?pickup=BLR&dropoff=BLR&from=...&to=...&category=SUV
    API->>ES: locations + categories matching
    API->>Inv: bulk availability for (location, category, dateRange)
    Inv-->>API: counts
    API-->>U: results with priced quotes
```

## 2. Reserve (Category)

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Inv
    U->>API: POST /reservations/hold {mode:CATEGORY, locationId, categoryId, pickup, dropoff}
    API->>Inv: UPDATE inventory SET held=held+1 WHERE date IN range AND available>=1
    Inv-->>API: ok
    API->>API: INSERT reservation HOLD
    API-->>U: holdExpiresAt
    Note over U,API: pay → confirm flow
```

## 3. Reserve (Specific Vehicle)

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Av as VehicleAvailability
    U->>API: POST /reservations/hold {mode:SPECIFIC, vehicleId, pickup, dropoff}
    API->>Av: UPDATE vehicle_availability SET reserved_by=$resId WHERE vehicle_id=$1 AND date IN range AND reserved_by IS NULL
    alt all dates marked
      Av-->>API: ok
      API->>API: INSERT reservation HOLD
    else
      API-->>U: 409 NOT_AVAILABLE
    end
```

## 4. Pickup → Agreement

```mermaid
sequenceDiagram
    actor U as Customer
    participant API
    participant Vh as Vehicle
    U->>API: POST /reservations/{id}/pickup
    API->>Vh: assign specific vehicle (if category)
    API->>API: capture pickup odometer/fuel/photos → RentalAgreement
    API->>API: reservation status = PICKED_UP
    API-->>U: agreement signed
```

## 5. Drop-off + Billing

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Vh
    participant Bill as BillingService
    U->>API: POST /reservations/{id}/dropoff {odometer, fuel, photos}
    API->>API: compute damage diff + extra-km + late-return charges
    API->>Bill: charge add-ons via PSP
    API->>Vh: vehicle.currentLocation = dropoffLoc
    API->>API: reservation status = RETURNED → CLOSED
```
