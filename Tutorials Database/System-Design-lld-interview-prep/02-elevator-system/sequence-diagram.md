# Elevator System — Sequence Diagrams

## 1. Hall Call → Assignment → Pickup

```mermaid
sequenceDiagram
    actor Rider
    participant Floor
    participant Building
    participant Disp as Dispatcher
    participant E as Elevator
    participant Door

    Rider->>Floor: press UP button
    Floor->>Building: hallCall(floor=5, dir=UP)
    Building->>Disp: assign(request)
    Disp->>Disp: compute ETA per elevator
    Disp-->>Building: elevator E2
    Building->>E: enqueue(5)
    loop tick every 100ms
        E->>E: state.tick(this)
    end
    Note over E: arrives at floor 5
    E->>Door: open()
    Door-->>E: opened
    Rider->>E: enter, press destination 12
    E->>E: enqueue(12)
    E->>Door: close()
    Note over E: resumes MOVING_UP toward 12
```

## 2. Multi-Request Optimization (LOOK)

```mermaid
sequenceDiagram
    participant E as Elevator (at 3, moving up)

    Note over E: queue = {7, 12}
    E->>E: tick → floor 4
    E->>E: tick → floor 5
    Note over E: hall call UP from floor 6 enqueued
    E->>E: tick → floor 6 → STOP & open
    E->>E: close, tick → floor 7 → STOP & open
    E->>E: close, tick → floor 12 → STOP & open
    Note over E: queue empty → IDLE
    Note over E: hall call DOWN from floor 8 enqueued
    E->>E: reverse → MOVING_DOWN
    E->>E: tick → 11 → 10 → 9 → 8 → STOP
```

The LOOK algorithm only reverses when nothing remains in the current direction.

## 3. Emergency Mode

```mermaid
sequenceDiagram
    actor Operator
    participant Building
    participant FireH as FireModeHandler
    participant E1 as Elevator 1
    participant E2 as Elevator 2

    Operator->>Building: activateFireMode()
    Building->>FireH: enable()
    par
        FireH->>E1: redirectToGround()
        E1->>E1: clear queue → MOVING_DOWN → ground
        E1->>E1: open & hold doors
    and
        FireH->>E2: redirectToGround()
        E2->>E2: clear queue → MOVING_DOWN → ground
        E2->>E2: open & hold doors
    end
    Note over Building: all subsequent requests dropped until fire mode cleared
```

## 4. Concurrent Hall Calls

```mermaid
sequenceDiagram
    actor R1
    actor R2
    participant Building
    participant Disp as Dispatcher
    participant E1
    participant E2

    par
        R1->>Building: hallCall(8, UP)
    and
        R2->>Building: hallCall(15, UP)
    end
    Building->>Disp: assign(r1)
    Disp->>Disp: lock dispatcher
    Disp-->>Building: E1 (closer to 8)
    Disp->>Disp: release lock
    Building->>Disp: assign(r2)
    Disp->>Disp: lock dispatcher
    Disp-->>Building: E2 (closer to 15 OR E1 already on the way up)
    Disp->>Disp: release lock
    Building->>E1: enqueue(8)
    Building->>E2: enqueue(15)
```

The dispatcher mutex prevents both requests from being assigned based on the same stale ETA snapshot.

## 5. Heartbeat & Failover

```mermaid
sequenceDiagram
    participant E as Elevator E3
    participant HB as HeartbeatMonitor
    participant Building

    loop every 1s
        E->>HB: heartbeat(E3, state, floor)
    end
    Note over E: motor fault, process freezes
    HB->>HB: missed 3 consecutive heartbeats
    HB->>Building: markOutOfService(E3)
    Building->>Building: reassign E3's queued requests
    Note over Building: ops alert paged
```
