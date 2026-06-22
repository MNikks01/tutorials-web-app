# Parking Lot — Class Diagram

## Mermaid Class Diagram

```mermaid
classDiagram
    class ParkingLot {
        -id: string
        -name: string
        -floors: ParkingFloor[]
        -allocationStrategy: ISpotAllocationStrategy
        -pricingStrategy: IPricingStrategy
        +issueTicket(vehicle) Ticket
        +processExit(ticketId, payment) Receipt
        +getAvailabilityByType() Map~SpotType, int~
    }

    class ParkingFloor {
        -floorNumber: int
        -spots: ParkingSpot[]
        +findAvailableSpot(vehicleType) ParkingSpot
        +getSpotById(id) ParkingSpot
    }

    class ParkingSpot {
        <<abstract>>
        -spotId: string
        -spotType: SpotType
        -status: SpotStatus
        -currentVehicle: Vehicle
        +reserve(vehicle) bool
        +release() void
        +canFit(vehicleType) bool
    }

    class MotorcycleSpot {
    }
    class CompactSpot {
    }
    class LargeSpot {
    }
    class ElectricSpot {
        -chargerType: string
        +startCharging() void
    }

    class Vehicle {
        <<abstract>>
        -licensePlate: string
        -vehicleType: VehicleType
    }

    class Ticket {
        -ticketId: string
        -vehicle: Vehicle
        -spot: ParkingSpot
        -entryAt: Date
        -exitAt: Date
        -status: TicketStatus
        +markPaid() void
        +durationHours() number
    }

    class Gate {
        <<abstract>>
        -gateId: string
        -gateType: GateType
    }

    class EntryGate {
        -allocator: ISpotAllocationStrategy
        +issueTicket(vehicle) Ticket
    }

    class ExitGate {
        -pricing: IPricingStrategy
        +processExit(ticketId, paymentMethod) Receipt
    }

    class ISpotAllocationStrategy {
        <<interface>>
        +findSpot(floors, vehicleType) ParkingSpot
    }

    class FirstAvailableStrategy {
        +findSpot(floors, vehicleType) ParkingSpot
    }

    class NearestToEntryStrategy {
        +findSpot(floors, vehicleType) ParkingSpot
    }

    class IPricingStrategy {
        <<interface>>
        +computeFee(ticket) Money
    }

    class FlatHourlyPricing {
        -ratePerHour: Map~SpotType, decimal~
        +computeFee(ticket) Money
    }

    class WeekdayWeekendPricing {
        +computeFee(ticket) Money
    }

    class Payment {
        -paymentId: string
        -ticketId: string
        -amount: Money
        -method: PaymentMethod
        -status: PaymentStatus
    }

    class DisplayBoard {
        +onSpotChanged(spot) void
        +render() string
    }

    ParkingLot "1" o-- "1..*" ParkingFloor : owns
    ParkingFloor "1" o-- "1..*" ParkingSpot : owns
    ParkingSpot <|-- MotorcycleSpot
    ParkingSpot <|-- CompactSpot
    ParkingSpot <|-- LargeSpot
    ParkingSpot <|-- ElectricSpot
    Gate <|-- EntryGate
    Gate <|-- ExitGate
    ParkingLot --> ISpotAllocationStrategy
    ParkingLot --> IPricingStrategy
    ISpotAllocationStrategy <|.. FirstAvailableStrategy
    ISpotAllocationStrategy <|.. NearestToEntryStrategy
    IPricingStrategy <|.. FlatHourlyPricing
    IPricingStrategy <|.. WeekdayWeekendPricing
    Ticket --> ParkingSpot
    Ticket --> Vehicle
    Payment --> Ticket
    DisplayBoard ..> ParkingLot : observes
    EntryGate ..> Ticket : creates
    ExitGate ..> Payment : creates
```

## UML Explanation

### Classes

- **`ParkingLot`** — Aggregate root. Owns floors and references the two pluggable policies (`allocationStrategy`, `pricingStrategy`). Exposes two main operations: `issueTicket` and `processExit`. Everything else (gates, display boards, payments) talks to the lot through these two entry points.
- **`ParkingFloor`** — A container of spots scoped to a physical floor. Doesn't know about pricing or tickets — it only knows how to find an available spot on itself. This makes it cheap to add per-floor allocation strategies later (e.g., "fill from bottom floors first").
- **`ParkingSpot`** (abstract) — Each spot has a type, a status, and a reference to the current vehicle (when occupied). The `canFit(vehicleType)` method encapsulates compatibility: a motorcycle fits in any spot type, a compact fits in compact/large/electric, etc. Subclasses (`MotorcycleSpot`, `CompactSpot`, ...) carry type-specific behavior. `ElectricSpot` adds charging-related methods.
- **`Vehicle`** (abstract) — Customer asset; minimal — only the license plate matters for matching. Subclasses (`Motorcycle`, `Car`, `Truck`) encode the type.
- **`Ticket`** — The contract between entry and exit. Holds references to the vehicle and the spot, plus timestamps. Status enum: `ACTIVE | PAID | LOST | CANCELLED`. The `durationHours()` helper centralizes rounding rules.
- **`Gate`** (abstract) — Physical entry/exit point. `EntryGate` knows the allocation strategy; `ExitGate` knows the pricing strategy. Splitting them prevents the wide "do everything" gate interface.
- **`ISpotAllocationStrategy`** — Strategy pattern; encapsulates the policy "which available spot do we pick?" Two reference implementations: `FirstAvailable` and `NearestToEntry`.
- **`IPricingStrategy`** — Strategy pattern; encapsulates "how much does this ticket cost?" Two reference implementations: `FlatHourly` and `WeekdayWeekend`. Decorator-friendly for layering on discounts.
- **`Payment`** — Settled payment record. Persists per-ticket for audit and refunds.
- **`DisplayBoard`** — Observer of the lot. Subscribes to spot availability changes and updates a public view (LED board, mobile app, web).

### Relationships

- **Composition (`*--` in diagrams; `o--` here for "owns")** — `ParkingLot` owns `ParkingFloor`s; `ParkingFloor` owns `ParkingSpot`s. Lifecycle is bound: destroying the lot destroys the floors and spots.
- **Aggregation** — `Ticket` references a `ParkingSpot` and a `Vehicle`, but doesn't own them. The spot lives on after the ticket is closed.
- **Inheritance** — `MotorcycleSpot extends ParkingSpot`; `EntryGate extends Gate`; etc. Used sparingly — most variation goes through Strategy, not inheritance.
- **Dependency** — `DisplayBoard` depends on `ParkingLot` (observes it) but isn't part of the lot's aggregate. The lot doesn't know about display boards, only about a `SpotEventPublisher`.
- **Realization (interface impl)** — `FlatHourlyPricing` realizes `IPricingStrategy`.

### Why this shape

The aggregate root pattern keeps the consistency boundary small: when `issueTicket` runs, only the lot needs to coordinate. The strategy interfaces let the same lot serve "lots of free spots, simple pricing" (a small operator) and "complex pricing, smart allocation" (an airport) without rewriting the core.

A common interviewer trap is to push for `Spot` and `Vehicle` to know about each other in detail (e.g., `Vehicle.preferredSpotType`). Resist this: spot compatibility is a fact about spots and types, not about specific vehicles. Keeping `Vehicle` thin makes the model easier to extend.
