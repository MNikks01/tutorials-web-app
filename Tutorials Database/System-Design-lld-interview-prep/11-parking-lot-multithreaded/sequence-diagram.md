# Parking Lot Multi-Threaded — Sequence Diagrams

## 1. CAS Allocation (Happy Path)

```mermaid
sequenceDiagram
    actor T1 as Thread A
    participant Lot
    participant Spot as Spot[42]
    T1->>Lot: allocate(CAR)
    Lot->>Lot: scan candidates
    Lot->>Spot: compareAndSet(AVAILABLE, RESERVED)
    Spot-->>Lot: true
    Lot-->>T1: spot 42 reserved
```

## 2. CAS Retry Storm Under Contention

```mermaid
sequenceDiagram
    participant T1
    participant T2
    participant T3
    participant Spot
    par
        T1->>Spot: CAS(AVAILABLE, RESERVED)
    and
        T2->>Spot: CAS(AVAILABLE, RESERVED)
    and
        T3->>Spot: CAS(AVAILABLE, RESERVED)
    end
    Spot-->>T1: true
    Spot-->>T2: false
    Spot-->>T3: false
    T2->>T2: backoff(1ms)
    T3->>T3: backoff(2ms)
    T2->>Lot: pick next candidate
    T3->>Lot: pick next candidate
```

## 3. Striped Lock Allocation

```mermaid
sequenceDiagram
    participant T as Thread
    participant Stripe as Striped Lock #7
    participant Spot
    T->>Stripe: lock()
    Stripe-->>T: granted
    T->>Spot: read status
    alt AVAILABLE
        T->>Spot: status = RESERVED
        T->>Stripe: unlock()
    else
        T->>Stripe: unlock()
        T->>T: try next spot
    end
```

## 4. Multi-Spot Reservation with Lock Ordering

```mermaid
sequenceDiagram
    participant T
    participant LM as LockManager
    Note over T: Need spots {17, 9, 23} → sort to {9, 17, 23}
    T->>LM: lock(9)
    T->>LM: lock(17)
    T->>LM: lock(23)
    T->>T: verify all AVAILABLE
    alt all available
        T->>T: reserve all
        T->>LM: unlock(23, 17, 9)
    else partial
        T->>LM: unlock(23, 17, 9)
        T->>T: retry with different candidates
    end
```

Sorting by spot id before locking guarantees no deadlock under any interleaving.

## 5. Reservation TTL Sweeper

Same as base Parking Lot — a background thread reverts `RESERVED` rows older than 60 s.
