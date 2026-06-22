# Multi-Elevator Management — Sequence Diagrams

## 1. Destination Dispatch (Lobby)

```mermaid
sequenceDiagram
    actor R as Rider
    participant K as Lobby Kiosk
    participant B as Bank
    participant O as Optimizer
    participant E as Elevator

    R->>K: tap floor 27
    K->>B: submitDestinationCall(origin=1, dest=27)
    B->>O: decide(call, elevators[])
    O->>O: filter (maintenance, zone, capacity)
    O->>O: compute cost per candidate
    O-->>B: Assignment(elevatorId=E3, etaWait=12s, etaRide=55s)
    B->>E3: enqueue(1) and enqueue(27) bound to this rider's group
    B-->>K: "Take elevator C"
    K-->>R: "Elevator C, 12 seconds"
```

## 2. Reactive Hall Call

```mermaid
sequenceDiagram
    actor R
    participant B as Bank
    participant O as Optimizer
    participant E as Elevator

    R->>B: hall call (floor 14, UP)
    B->>O: decide(call, elevators)
    O-->>B: Assignment(E2)
    B->>E2: enqueue(14)
    Note over R: enters E2, presses 22 inside
    R->>E2: cabin call 22
    E2->>E2: enqueue(22), continue LOOK
```

## 3. Peak Detection

```mermaid
sequenceDiagram
    participant H as HistoryBuffer (60s)
    participant P as PeakPredictor
    participant B as Bank

    loop every 10s
      P->>H: read calls (60s)
      P->>P: if 80%+ are UP from floors 1-3 → UP_PEAK
      P->>B: setMode(UP_PEAK)
    end
    Note over B: cost function now penalizes "going up empty"
```

## 4. Failover

```mermaid
sequenceDiagram
    participant O1 as Optimizer (Primary)
    participant O2 as Optimizer (Standby)
    participant L as LeaderLock
    participant E as Elevators

    O1-xL: heartbeat (lost)
    L-->>O2: lease expired
    O2->>L: acquire()
    L-->>O2: granted
    O2->>E: subscribe to heartbeats
    O2->>O2: rebuild state from elevators' reported queues
    Note over O2: takes over decision-making
```

## 5. Fallback to LOOK

```mermaid
sequenceDiagram
    participant B as Bank
    participant E as Elevator
    Note over B: optimizer unreachable → fallback mode
    B->>E: dispatch via per-elevator LOOK queue
    Note over E: behaves like 02-elevator-system
```
