# Elevator System — Class Diagram

```mermaid
classDiagram
    class Building {
        -id: string
        -floors: Floor[]
        -elevators: Elevator[]
        -dispatcher: Dispatcher
        +pressHallButton(floor, dir) void
        +pressCabinButton(elevatorId, floor) void
    }

    class Floor {
        -floorNumber: int
        -upRequested: bool
        -downRequested: bool
        -display: Display
    }

    class Elevator {
        -id: string
        -currentFloor: int
        -direction: Direction
        -state: IElevatorState
        -queue: SortedSet~int~
        -capacityKg: int
        -currentLoadKg: int
        -door: Door
        +tick() void
        +enqueue(floor) void
        +setState(s) void
    }

    class IElevatorState {
        <<interface>>
        +tick(elevator) void
        +name() string
    }

    class IdleState
    class MovingUpState
    class MovingDownState
    class DoorOpeningState
    class DoorOpenState
    class DoorClosingState
    class EmergencyState
    class MaintenanceState

    class Door {
        -state: DoorState
        -openMs: int
        +open() void
        +close() void
    }

    class Display {
        +render(floor, dir) string
    }

    class Dispatcher {
        -strategy: IDispatchStrategy
        +assign(request, elevators) Elevator
    }

    class IDispatchStrategy {
        <<interface>>
        +choose(request, elevators) Elevator
    }
    class NearestCarStrategy
    class LookStrategy
    class DestinationDispatchStrategy

    class ElevatorRequest {
        -type: RequestType
        -originFloor: int
        -destinationFloor: int
        -direction: Direction
        -createdAt: Date
    }

    class FireModeHandler
    class MaintenanceHandler
    class NormalHandler

    Building "1" o-- "1..*" Floor
    Building "1" o-- "1..*" Elevator
    Building "1" *-- "1" Dispatcher
    Elevator "1" *-- "1" Door
    Elevator --> IElevatorState
    IElevatorState <|.. IdleState
    IElevatorState <|.. MovingUpState
    IElevatorState <|.. MovingDownState
    IElevatorState <|.. DoorOpeningState
    IElevatorState <|.. DoorOpenState
    IElevatorState <|.. DoorClosingState
    IElevatorState <|.. EmergencyState
    IElevatorState <|.. MaintenanceState
    Dispatcher --> IDispatchStrategy
    IDispatchStrategy <|.. NearestCarStrategy
    IDispatchStrategy <|.. LookStrategy
    IDispatchStrategy <|.. DestinationDispatchStrategy
    Floor "1" *-- "1" Display
    Dispatcher ..> ElevatorRequest
    FireModeHandler --|> NormalHandler : chain
    MaintenanceHandler --|> NormalHandler : chain
```

## Explanation

### Building (Aggregate Root)
Composes floors, elevators, and the dispatcher. Receives all external input (hall + cabin button presses) and delegates internally. The aggregate boundary keeps invariants consistent: no orphan elevators, no requests routed before initialization.

### Elevator + IElevatorState
Each elevator delegates `tick()` to its current state. States encapsulate behavior:
- `MovingUpState.tick()` increments floor; on reaching a queued floor transitions to `DoorOpeningState`.
- `DoorOpenState.tick()` decrements a timer; on expiry transitions to `DoorClosingState`.
- `IdleState.tick()` does nothing until a request arrives.

This is the **State pattern**. Adding `MaintenanceState` and `EmergencyState` is purely additive — no existing state needs editing.

### Dispatcher + IDispatchStrategy
The dispatcher's job is to pick the elevator that minimizes a cost (typically ETA + age of request). Strategies:
- `NearestCarStrategy` — simplest; picks the elevator with minimum `|currentFloor - originFloor|` that's idle or going toward the caller.
- `LookStrategy` — extends NearestCar with starvation guard (boost requests > 90s old).
- `DestinationDispatchStrategy` — riders enter destination in the lobby; dispatcher groups co-destination riders to the same cabin.

### Handlers (Chain of Responsibility)
Incoming requests pass through a chain:
1. `FireModeHandler` — if fire mode active, redirect all to ground; drop user requests.
2. `MaintenanceHandler` — skip out-of-service elevators.
3. `NormalHandler` — invoke dispatcher.

Each handler may short-circuit. New behaviors (e.g., VIP override) drop into the chain.

### Relationships

- **Composition (`*--`)**: `Elevator *-- Door` (door dies with elevator).
- **Aggregation (`o--`)**: `Building o-- Elevator` — elevators live in the building but you could swap them out.
- **Realization**: states realize `IElevatorState`, strategies realize `IDispatchStrategy`.
- **Inheritance**: handlers inherit from `NormalHandler` and call `super.handle(...)` after their own check.
- **Dependency**: `Dispatcher ..> ElevatorRequest` — uses but doesn't own.
