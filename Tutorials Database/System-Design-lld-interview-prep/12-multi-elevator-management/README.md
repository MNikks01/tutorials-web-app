# Multi-Elevator Management (Skyscraper Dispatch)

> Extension of `02-elevator-system`. Focus: dispatching N elevators across M floors with global optimality, destination dispatch, and zoning. Companies: Otis, Schindler, Mitsubishi Electric, Amazon (warehouse logistics).

## 1. Problem Statement

Design the dispatch brain for a building with **N ≥ 6 elevators serving M ≥ 50 floors**. Goal: minimize average wait + ride time across all riders.

Constraints: heterogeneous elevators (express vs local, freight, VIP); peak loads (lobby up-peak in morning); zoning (some elevators serve only floors 1–25).

## 2. Requirement Gathering

### Functional
- Coordinate N elevators globally.
- Support destination dispatch (rider enters destination at lobby kiosk).
- Honor zones, express elevators, service modes.
- Fall back to per-elevator LOOK when global optimizer unavailable.

### Non-Functional
- Dispatch decision p99 < 200 ms.
- Average wait < 30 s during peak.
- Survive any single elevator failure.

### Extended
- Predictive pre-positioning (ML-based).
- Multi-bank coordination (high-rise + low-rise banks).
- Priority overrides (freight, medical).

### Out of scope
Already covered in `02-elevator-system`: per-elevator state machines, motor/door control.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities (delta)

| Entity | Purpose |
|---|---|
| **ElevatorBank** | A group of elevators sharing dispatch (low-rise, high-rise, freight) |
| **DispatchOptimizer** | Global decision: which elevator gets which call |
| **ZoneRule** | Constraint: elevator E can only serve floors [a, b] |
| **DestinationDispatchKiosk** | Lobby UI that captures destination at call time |
| **AssignmentPlan** | Output: (callId → elevatorId, expected ETA) |
| **PeakPredictor** | Detects up-peak / down-peak / lunch and switches strategies |

## 5. Domain Model

Two dispatch modes:
1. **Reactive (hall calls + cabin calls):** classic; rider presses UP/DOWN, picks destination in cabin. Optimizer chooses elevator at hall-call time.
2. **Destination Dispatch:** rider enters destination on lobby kiosk; system assigns elevator before they enter; cabin has no destination buttons. Massive efficiency gain in tall buildings.

**Cost function** for assignment: `cost(call, elevator) = expectedRiderWait + expectedRiderRide + globalImpact(elevator's existing queue)`. Optimizer picks `argmin`.

**Peak prediction**: count direction of hall calls in last 60 s; if 80% are UP from floors 1–3 → up-peak → bias elevators to return to lobby empty.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Per-elevator state machine unchanged (see `02-elevator-system`). Bank-level state:

```mermaid
stateDiagram-v2
    [*] --> NORMAL
    NORMAL --> UP_PEAK: detector
    NORMAL --> DOWN_PEAK: detector
    NORMAL --> LUNCH: detector
    UP_PEAK --> NORMAL: detector resets
    NORMAL --> EMERGENCY: fire/lockdown
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | `IDispatchOptimizer` (CostBased, ML-Learned, Genetic) |
| **State** | Bank mode (NORMAL/UP_PEAK/DOWN_PEAK/LUNCH/EMERGENCY) |
| **Chain of Responsibility** | Filter chain: Maintenance → Zone → Capacity → Optimizer |
| **Observer** | Bank subscribes to per-elevator state events |
| **Singleton** | One Optimizer per bank, leader-elected for HA |
| **Composite** | Building = list of Banks; Bank = list of Elevators |

## 12. SOLID
Standard. Critically: dispatcher depends on `IElevator`, never the concrete elevator.

## 13. Concurrency

- Hall calls arrive concurrently. Optimizer serializes via a per-bank work queue (single-threaded consumer) — keeps decisions globally consistent.
- Multi-bank coordination via shared in-memory state; leader-elected for HA.
- DB writes (audit log) asynchronous.

## 14. Scalability

- One optimizer per bank (~6–10 elevators). One bank per JVM.
- Per-building: ≤ 5 banks → ≤ 5 optimizer processes.
- Scaling concern is **decision latency**, not RPS.

## 15. Reliability

- Heartbeats from each elevator; missed 3 → removed from optimizer's view.
- Optimizer crash → standby promoted via leader lock (etcd/Zookeeper); standby reconstructs state from elevator heartbeats.
- Fallback per-elevator LOOK if optimizer unreachable.

## 16. Security

- Destination dispatch kiosks authenticated (badge or biometric).
- VIP / freight overrides RBAC.
- Audit log of every assignment.

## 17. Extensibility

- New optimizer (ML model) → new `IDispatchOptimizer`.
- New peak type (e.g., evacuation drill) → new state transition.
- Predictive pre-positioning → wrap optimizer with `PredictivePrePositioner`.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Single optimizer per bank | Distributed | Decision globality > availability margin; HA via leader election |
| Destination dispatch | Classic | Up to 30% wait reduction in tall buildings; capital cost higher |
| Cost-based heuristic | ML | Heuristic is auditable; ML is the v3 step |

## 19. Interview Discussion

**Q: Why a global optimizer?**
A: Per-elevator LOOK is locally optimal but globally wasteful (multiple elevators going to similar floors). A central view chooses the best elevator for each call considering all elevators' commitments.

**Q: Up-peak strategy?**
A: After dropping a rider above ground, return to lobby empty rather than waiting on the floor. Most riders are coming from lobby; reduces wait.

**Q: Cost function?**
A: `wait + ride + commitmentPenalty`. Wait is time to reach caller; ride is time to destination; commitment penalty discourages over-loading one elevator.

**Q: How do you avoid two riders to same destination getting different elevators?**
A: Destination dispatch groups calls bound for same floor onto same elevator if it's en route.

**Q: HA?**
A: Active-passive leader election. Loss of optimizer = fallback to per-elevator LOOK; degraded but operational.

## 20. Evolution Roadmap

**v1** — per-bank cost-based optimizer; classic hall calls.
**v2** — destination dispatch at lobby; peak detection.
**v3** — ML-tuned cost function; predictive positioning.
**v4** — building-wide federation (e.g., shared lobby across multiple banks).

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Cost function returns lower for closer-idle elevators.
- Up-peak bias verified by simulation: 100 lobby calls, optimizer prefers empty cars.
- Zone constraint never violated.
- Optimizer fails → falls back to LOOK per elevator.

## 23. Key Learnings

- **Per-elevator algorithms ≠ globally optimal.** Centralized optimizer matters in tall buildings.
- **Destination dispatch** is the single biggest UX upgrade.
- **Peak prediction** is simple heuristics + counts; doesn't need ML at v1.
- **Single-threaded decision queue** keeps the optimizer race-free and reasonable to test.
