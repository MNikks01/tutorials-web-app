# Ride Sharing — Sequence Diagrams

## 1. Request & Match

```mermaid
sequenceDiagram
    actor R as Rider
    participant API as RideService
    participant Geo as GeoIndex (Redis)
    participant Match as Matcher
    participant Notif as DriverNotifier
    participant Driver
    participant DB as Postgres

    R->>API: POST /rides {pickup, drop, vehicleType}
    API->>API: validate, compute fare estimate
    API->>DB: INSERT ride (state=REQUESTED)
    API->>Match: match(rideRequest)
    Match->>Geo: nearby(pickup, 5km, vehicleType)
    Geo-->>Match: candidates[]
    Match->>Match: rank by ETA × rating
    loop until offer accepted or candidates exhausted
        Match->>Notif: offer(driver, ride) with 10s TTL
        Notif->>Driver: push notification
        alt accepted
            Driver->>API: POST /rides/{id}/accept (with Redis lock)
            API->>API: state CAS REQUESTED→MATCHED, driver CAS IDLE→EN_ROUTE_TO_PICKUP
            API-->>R: assigned driver + ETA
        else timeout/reject
            Note over Match: try next candidate
        end
    end
    alt no driver
        API->>DB: UPDATE ride state=CANCELLED
        API-->>R: no driver available
    end
```

## 2. Pickup → Ride → Completion

```mermaid
sequenceDiagram
    participant Driver
    participant API
    participant DB
    participant Wallet
    participant Bus

    Driver->>API: POST /rides/{id}/arrived
    API->>DB: state MATCHED → ARRIVED
    Driver->>API: POST /rides/{id}/start
    API->>DB: state ARRIVED → IN_RIDE; record startedAt
    loop GPS pings
        Driver->>API: location update
        API->>API: record polyline
    end
    Driver->>API: POST /rides/{id}/complete {endLocation}
    API->>API: compute distance + duration
    API->>API: price = pricingEngine.compute(...)
    API->>Wallet: charge(rider, amount, rideId)
    Wallet-->>API: paymentId
    API->>DB: state IN_RIDE → COMPLETED; driver state EN_ROUTE_TO_DROP → ONLINE_IDLE
    API->>Bus: RideCompleted
```

## 3. Cancel by Rider

```mermaid
sequenceDiagram
    actor R as Rider
    participant API
    participant Policy as CancellationPolicy
    participant DB
    participant Wallet

    R->>API: POST /rides/{id}/cancel
    API->>Policy: chargeFee(state, elapsed, distance)
    Policy-->>API: fee or 0
    alt fee > 0
        API->>Wallet: charge(rider, fee)
    end
    API->>DB: state -> CANCELLED; driver -> ONLINE_IDLE
    API-->>R: cancelled, fee applied
```

## 4. Location Ingestion (Hot Path)

```mermaid
sequenceDiagram
    participant Driver
    participant Edge as Edge Ingestor
    participant Kafka
    participant Cons as Consumer
    participant Redis
    participant PG

    Driver->>Edge: POST /locations {lat,lng,ts}
    Edge->>Kafka: produce(driverId, location)
    Edge-->>Driver: 202
    Cons->>Kafka: consume
    Cons->>Redis: GEOADD region:set driverId lng lat
    alt every 10th ping
        Cons->>PG: INSERT driver_location_history
    end
```

Note: only every Nth location is persisted — the long tail is in Kafka for replay if needed.

## 5. Surge Recompute

```mermaid
sequenceDiagram
    participant Cron as SurgeJob (60s)
    participant Redis
    participant PG

    loop every 60s
        Cron->>Redis: count online drivers per cell
        Cron->>PG: count active requests per cell (last 60s)
        Cron->>Cron: multiplier = clamp(demand / supply, 1.0, 3.0)
        Cron->>Redis: HSET surge:region:cell multiplier
    end
```

The pricing engine reads `surge:region:cell` at request time; cells are H3 res-9 (~150 m hex).

## 6. Failover

```mermaid
sequenceDiagram
    participant Primary as Primary Region
    participant Secondary
    participant LB

    Note over Primary: outage
    LB->>LB: health check fails
    LB->>Secondary: route traffic
    Secondary->>Secondary: warm up GeoIndex from Kafka replay
    Secondary->>LB: ready
```
