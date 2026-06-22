# Multi-Elevator Management — Class Diagram

```mermaid
classDiagram
    class Building { -id; -banks[] }
    class ElevatorBank {
      -id; -elevators[]; -zoneRules[]; -mode: BankMode
      -optimizer: IDispatchOptimizer
      +submitHallCall(call) Assignment
      +submitDestinationCall(call) Assignment
    }
    class Elevator { -id; -state; -queue[]; -capacity; -currentFloor; -direction; -zone }
    class HallCall { -id; -floor; -direction; -createdAt }
    class DestinationCall { -id; -originFloor; -destinationFloor; -groupSize; -createdAt }
    class Assignment { -callId; -elevatorId; -expectedWaitSec; -expectedRideSec }
    class IDispatchOptimizer {
      <<interface>>
      +decide(call, elevators) Assignment
    }
    class CostBasedOptimizer { -costFn: CostFunction }
    class CostFunction { +cost(call, elevator, mode) double }
    class IZoneRule {
      <<interface>>
      +allows(elevator, floor) bool
    }
    class FloorRangeZone { -minFloor; -maxFloor }
    class ExpressZone { -stopAtFloors[] }
    class IFilter {
      <<interface>>
      +eligible(elevators, call) Elevator[]
    }
    class MaintenanceFilter
    class ZoneFilter
    class CapacityFilter
    class PeakPredictor { +detect(history) BankMode }
    class BankMode { <<enumeration>> NORMAL UP_PEAK DOWN_PEAK LUNCH EMERGENCY }
    class LeaderLock { +acquire() bool; +heartbeat() void }

    Building "1" o-- "*" ElevatorBank
    ElevatorBank "1" o-- "*" Elevator
    ElevatorBank "1" o-- "*" IZoneRule
    ElevatorBank --> IDispatchOptimizer
    ElevatorBank --> PeakPredictor
    IDispatchOptimizer <|.. CostBasedOptimizer
    CostBasedOptimizer --> CostFunction
    CostBasedOptimizer --> IFilter
    IFilter <|.. MaintenanceFilter
    IFilter <|.. ZoneFilter
    IFilter <|.. CapacityFilter
    IZoneRule <|.. FloorRangeZone
    IZoneRule <|.. ExpressZone
    ElevatorBank --> LeaderLock
```

## Explanation

- **`ElevatorBank`** is the consistency boundary for a dispatch decision. One bank = one optimizer = one leader.
- **`IDispatchOptimizer`** decides; `CostFunction` is its plug. Replace with ML later.
- **`IFilter`** chain narrows the candidate set before cost evaluation: maintenance → zone → capacity. Each filter is small + testable.
- **`PeakPredictor`** changes `BankMode`, which the cost function consults to bias decisions.
- **`LeaderLock`** keeps exactly one optimizer per bank active across redundant nodes.
