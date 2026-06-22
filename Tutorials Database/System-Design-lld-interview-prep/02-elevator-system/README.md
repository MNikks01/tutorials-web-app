# Elevator System

> Companies: Amazon, Google, Microsoft, Uber. Tests state machines, scheduling algorithms, and multi-elevator dispatch.

## 1. Problem Statement

Design an elevator control system for a building with N elevators serving M floors. Riders request elevators from inside (destination floor) or outside (direction). The system must move elevators efficiently while honoring all requests.

**Constraints:** N up to 10 elevators, M up to 100 floors, multiple riders per elevator, weight limit per elevator.
**Assumptions:** elevator door, motor, sensors are modeled as primitives; emergency stops short-circuit normal flow.

## 2. Requirement Gathering

### Functional Requirements
- Riders press hall buttons (UP/DOWN) on each floor.
- Riders press destination buttons inside the cabin.
- Dispatcher assigns the best elevator to a hall request.
- Elevator opens doors at requested floors, then continues.
- Show current floor + direction on each cabin and floor display.
- Honor weight and passenger limits.

### Non-Functional Requirements
- Average wait time < 60 s in a 20-floor building.
- Door cycle ≤ 5 s.
- 99.99% availability (one elevator failure ≠ system failure).

### Extended Requirements
- VIP / Service mode (skip other requests).
- Maintenance mode (out of service).
- Fire/Emergency mode (return to ground, open doors).
- Energy-saving (idle elevator returns to designated floor).

### Out of Scope
- Hardware sensor protocols (CAN bus, etc.).
- Physical safety brake logic.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose | Key attributes |
|--------|---------|---------------|
| **Building** | Aggregate root | id, floors[], elevators[], dispatcher |
| **Floor** | A serviceable level | floorNumber, hallButtons (UP/DOWN), display |
| **Elevator** | One cabin + motor + doors | id, currentFloor, direction, state, requestQueue, capacity |
| **ElevatorRequest** | External (hall) or internal (cabin) request | originFloor, destinationFloor, direction, requestType |
| **Dispatcher** | Assigns requests to elevators | strategy |
| **DispatchStrategy** | Algorithm (LOOK, SCAN, nearest-car) | chooseElevator(request, elevators) |
| **Door** | Open/close mechanism | state, openMs |
| **Display** | Shows floor + direction | render() |

## 5. Domain Model

The dispatcher is the brain; elevators are state machines that consume requests. The dispatcher picks **which** elevator to assign a hall call to; once assigned, the elevator schedules its own internal stops greedily by the LOOK algorithm (continue in current direction until no more requests in that direction; then reverse).

Hall requests are direction-sensitive — pressing UP on floor 5 means "I want an elevator going up". The dispatcher ignores elevators moving in the opposite direction unless they're idle.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> MOVING_UP: request above
    IDLE --> MOVING_DOWN: request below
    MOVING_UP --> STOPPED_AT_FLOOR: reach requested floor
    MOVING_DOWN --> STOPPED_AT_FLOOR: reach requested floor
    STOPPED_AT_FLOOR --> DOOR_OPENING: arrive
    DOOR_OPENING --> DOOR_OPEN: doors fully open
    DOOR_OPEN --> DOOR_CLOSING: timer
    DOOR_CLOSING --> MOVING_UP: more requests above & going up
    DOOR_CLOSING --> MOVING_DOWN: more requests below & going down
    DOOR_CLOSING --> IDLE: no more requests
    IDLE --> MAINTENANCE: admin
    MAINTENANCE --> IDLE: admin
    MOVING_UP --> EMERGENCY: alarm
    MOVING_DOWN --> EMERGENCY: alarm
    EMERGENCY --> IDLE: cleared
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md). (Most state is in-memory; persistence is for audit, telemetry, and configuration.)

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **State** | `Elevator` lifecycle | Each state's behavior (move/stop/open/close) is encapsulated; avoids giant switch. |
| **Strategy** | `DispatchStrategy` | Plug-in dispatchers (nearest car, LOOK, ML-based). |
| **Command** | `ElevatorRequest` | Requests queueable, cancellable, replayable in tests. |
| **Observer** | `Display` and `Notification` subscribe to elevator state changes | Decouple UI from elevator. |
| **Singleton** | `Building` | One per process; multi-process replicas read shared state from DB. |
| **Chain of Responsibility** | `EmergencyHandler → MaintenanceHandler → NormalHandler` | Pre-handlers can short-circuit normal flow. |
| **Facade** | `ElevatorSystemFacade` | Hide elevators + dispatcher behind one API. |

## 12. SOLID Principles

- **SRP**: Elevator only handles motion + doors; Dispatcher only picks elevators.
- **OCP**: New dispatch strategies plug into `IDispatchStrategy`.
- **LSP**: All concrete `ElevatorState` implementations honor the `tick()` contract.
- **ISP**: `IHallButton` (just `press(direction)`) is separate from `ICabinButton` (just `press(floor)`).
- **DIP**: Dispatcher depends on `IElevator`, not on the concrete class.

## 13. Concurrency Handling

- **Single elevator**: a tick loop runs every 100 ms; requests are enqueued onto a thread-safe priority queue.
- **Multi-elevator**: dispatcher mutex-protects assignment so two simultaneous hall calls don't both go to the same closest elevator with stale "elevator A is closest" reads.
- **Optimistic vs pessimistic**: this is a low-rate domain (peak ~5 hall calls/s in a 50-floor tower). Pessimistic locking via a single mutex on the dispatcher is simpler and correct.
- **Distributed**: if the controller runs HA active-active, use a Redis-backed leader lock — only the leader assigns. Followers track state via replicated events.

## 14. Scalability Considerations

- One controller node per building is the norm; elevators are physical, request rate is low.
- For a high-rise (≥ 80 floors), use destination dispatch (Schindler PORT): rider enters destination at the lobby kiosk, the dispatcher groups co-destination riders into the same cabin.
- Horizontally scaling is unusual; vertical CPU scaling and HA failover are the norm.

## 15. Reliability

- **Heartbeats**: every elevator sends a heartbeat every 1 s. Missed 3 → mark `OUT_OF_SERVICE` and reassign queued requests.
- **Watchdog**: a separate process kills the controller if the tick loop stops responding.
- **Idempotent requests**: hall buttons publish requests with a debounce window (1 s); repeated presses don't requeue.
- **Persisted audit log**: every state transition logged to an append-only table for incident review.

## 16. Security

- Admin endpoints (maintenance, fire mode override) require RBAC.
- Hall buttons are physical; the API for software-driven requests (e.g., mobile pre-call) requires user auth + building tenancy check.
- Fire-mode override audit-logged with operator identity.

## 17. Extensibility

| Future requirement | How |
|---|---|
| Destination dispatch | New `DestinationDispatcher` implementing `IDispatchStrategy`. |
| Mobile pre-call | New API endpoint, same `ElevatorRequest` model. |
| ML-based dispatch | `LearnedDispatcher` strategy that calls a model service. |
| Voice control | Adapter in front of the API. |

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| LOOK over SCAN | SCAN goes to both ends | LOOK reverses earlier when no more requests in that direction → lower average wait |
| Strategy for dispatcher | Hardcoded "nearest car" | Strategy lets per-building tuning + A/B tests |
| Per-elevator queue vs single global queue | Single queue | Per-elevator queues localize state; dispatcher curates global view |
| Run controller in-process vs distributed | Distributed | In-process is simpler; HA via warm-standby suffices |

## 19. Interview Discussion

**Q: Two hall calls on the same floor at the same time — what happens?**
A: Debounced at the button. If they're genuinely different (UP and DOWN), they're separate requests served by separate elevators or by one elevator on its return.

**Q: How does dispatch work?**
A: For each idle/co-direction elevator, compute "estimated time of arrival" (ETA) = time to clear current queue + distance to caller. Assign to the minimum ETA.

**Q: How do you avoid starvation?**
A: ETA includes the age of the oldest pending request; if any request has waited > 90 s, it gets priority.

**Q: How do you handle emergency?**
A: A `FireModeHandler` short-circuits all assignments — all elevators redirected to ground, doors held open. Normal handler bypassed.

**Q: Why state machine and not flags?**
A: Flags lead to invalid combinations (`moving=true && doorOpen=true`). State machines make invalid transitions impossible to express.

**Q: How would you test this?**
A: Simulator: fast-forward time, fire scripted requests, assert invariants (no two riders at same floor lose service, ETA ≤ SLA).

## 20. Evolution Roadmap

**v1** — single elevator, in-memory, LOOK algorithm.
**v2** — multi-elevator with nearest-car dispatcher.
**v3** — destination dispatch + ML-tuned ETA.
**v4** — building-wide federation: shared lobby dispatch across multiple banks.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Single elevator: serves a request from floor 1 → 5 in correct # of ticks.
- LOOK: elevator going up serves all up-requests then reverses.
- Dispatcher picks nearest co-direction elevator.
- Idle elevator picks up request below it.
- Two simultaneous opposite-direction hall calls go to different elevators.
- Emergency mode redirects all elevators to ground.
- Overweight: elevator refuses to close doors until weight reduced.
- Starvation guard: oldest request gets priority after 90 s.

## 23. Key Learnings

- State machines beat flags for any non-trivial lifecycle.
- LOOK is the right default; nearest-car the right dispatcher default.
- Multi-elevator coordination is a global-view problem — single dispatcher is correct, replicate via leader election.
- Tests should be simulator-based — assertions on invariants, not on exact tick counts.
- Real-world systems blend hardware safety logic (out of scope here) with software dispatch.
