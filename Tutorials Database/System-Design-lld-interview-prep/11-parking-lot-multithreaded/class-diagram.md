# Parking Lot Multi-Threaded — Class Diagram

```mermaid
classDiagram
    class ParkingLot {
      -floors: ParkingFloor[]
      -lockStrategy: ILockStrategy
      -allocator: IAllocationStrategy
      +reserve(vehicle) Ticket
    }
    class ParkingSpot {
      -id; -type; -status: AtomicRef~SpotStatus~
      +tryReserveCas(v) bool
    }
    class ILockStrategy {
      <<interface>>
      +lockSpot(id) Lock
      +lockMany(ids[]) Lock[]
    }
    class StripedLockStrategy { -stripes: Striped~Lock~ }
    class PerSpotLockStrategy { -locks: Map~id, Lock~ }
    class LockFreeStrategy { Note: no locks, CAS only }
    class IAllocationStrategy {
      <<interface>>
      +allocate(lot, vehicleType) ParkingSpot?
    }
    class CasAllocator
    class StripedAllocator
    class MetricsAllocatorDecorator
    class BackoffPolicy {
      +waitFor(retry) Duration
    }
    class ReservationSweeper { +sweep() void }

    ParkingLot --> ILockStrategy
    ParkingLot --> IAllocationStrategy
    ILockStrategy <|.. StripedLockStrategy
    ILockStrategy <|.. PerSpotLockStrategy
    ILockStrategy <|.. LockFreeStrategy
    IAllocationStrategy <|.. CasAllocator
    IAllocationStrategy <|.. StripedAllocator
    MetricsAllocatorDecorator --|> IAllocationStrategy
    MetricsAllocatorDecorator --> IAllocationStrategy
    CasAllocator --> BackoffPolicy
```

## Explanation

- **`ParkingSpot.status`** is the central concurrency control point — wrapped in an `AtomicReference` so CAS is the natural primitive.
- **`ILockStrategy`** abstracts the locking model; the same `ParkingLot` works with stripe locks, per-spot locks, or lock-free.
- **`MetricsAllocatorDecorator`** wraps any allocator to record retry counts, lock-wait times — essential for tuning stripe size and backoff in production.
- **`BackoffPolicy`** keeps the CAS retry loop bounded.

The diagram intentionally surfaces concurrency primitives as **first-class objects** so they can be tested, swapped, and instrumented.
