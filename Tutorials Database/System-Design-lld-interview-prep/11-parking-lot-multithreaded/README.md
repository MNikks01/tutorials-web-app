# Parking Lot — Multi-Threaded Variant

> Extension of `01-parking-lot`. Same domain, but the focus is **concurrent correctness** with thousands of simultaneous gate operations. Companies: Amazon, Atlassian, Goldman Sachs.

## 1. Problem Statement

Same as Parking Lot, but:
- 100+ gates operating concurrently across multiple floors.
- Thread-safety is the **primary** design driver.
- Throughput goal: 1,000+ slot allocations/sec without double-booking.

## 2. Requirement Gathering

Same FRs/NFRs as base Parking Lot, plus:
- **Multi-threaded NFRs**: linearizable slot allocation; deadlock-free; no starvation.
- **Throughput**: 1,000 allocations/sec peak.
- **Latency**: p99 < 50 ms even under contention.

### Out of scope (already in base problem)
Pricing, displays, payment internals.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

Same as base, with concurrency primitives explicit:

| Entity | Concurrency aspect |
|---|---|
| **ParkingLot** | Lock manager / striped locks per floor |
| **ParkingSpot** | `AtomicReference<SpotStatus>` or DB CAS |
| **AllocationStrategy** | Stateless; thread-safe by design |
| **TicketRepository** | Concurrent map / DB |
| **LockManager** | Per-spot or per-floor mutex |

## 5. Domain Model

Two viable concurrency models:

1. **Lock-Free (CAS-based):** every spot has a `status: AtomicReference<SpotStatus>`. Allocate via `compareAndSet(AVAILABLE, RESERVED)`. No locks; retry on failure.
2. **Lock-Based (Striped Locks):** the lot has N stripes (e.g., per floor or per 100 spots); each allocation acquires the stripe lock for the candidate.

The lock-free approach wins for read-mostly workloads and avoids deadlocks entirely. Stripe locks are simpler to reason about but require disciplined lock ordering for multi-spot reservations.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Spot lifecycle adds an `IN_FLIGHT` virtual state during CAS retry — not persisted, just observed in contention windows.

## 9. API Design
See [`api-design.md`](./api-design.md). (Same API as base Parking Lot, with explicit retry semantics.)

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where |
|---|---|
| **Strategy** | `IAllocationStrategy` (still pluggable) |
| **Singleton** | `LockManager` (thread-safe init) |
| **Decorator** | `MetricsAllocationStrategy(base)` to instrument contention |
| **Producer-Consumer** | Async queue for gate events to ledger writers |
| **CAS / Lock-Free** | Direct on spot status |

## 12. SOLID
Same as base. The concurrency layer is a **decorator** over the base — SRP keeps allocation logic separate from locking.

## 13. Concurrency Handling — DEEP DIVE

### The race
Two threads read `spot.status == AVAILABLE`, both write `RESERVED`. Without protection, the second overwrites and the first thread thinks it owns the spot.

### Option A: Lock-Free CAS
```java
AtomicReference<SpotStatus> status;
boolean reserve() {
  return status.compareAndSet(AVAILABLE, RESERVED);
}
```
Pros: no deadlocks; readers never block. Cons: under heavy contention, retry storms can degrade throughput; needs backoff.

### Option B: Per-Spot Lock
```java
ReentrantLock lock;
boolean reserve() {
  if (!lock.tryLock(100, MILLISECONDS)) return false;
  try { if (status == AVAILABLE) { status = RESERVED; return true; } return false; }
  finally { lock.unlock(); }
}
```
Pros: easy to reason about. Cons: lock overhead per attempt; thousands of locks = memory.

### Option C: Striped Locks
```java
Striped<Lock> stripes = Striped.lazyWeakLock(64);  // Guava
Lock l = stripes.get(spotId);
l.lock(); try { ... } finally { l.unlock(); }
```
64 locks for 10,000 spots → minimal contention with bounded memory.

### Option D: DB-Native (distributed)
Already covered in base problem: `UPDATE ... WHERE status='AVAILABLE'` CAS.

### Recommendation
- **In-process single JVM:** Striped locks (B + C blend) for clarity. Lock-free CAS for hot paths with measurement.
- **Multi-JVM:** DB CAS or Redis Redlock; in-process locks are useless.

### Deadlock prevention (multi-spot reservation)
Always lock spots in canonical order (sorted by ID). Two requests touching {A, B} both lock A then B — no cycle.

### Starvation
Lock-free CAS can starve. Use bounded exponential backoff + a fallback to a single global lock after N retries.

## 14. Scalability

- Vertical: 16+ cores; pin allocator threads; partitioned spot caches.
- Horizontal: per-floor sharding (different JVM nodes handle different floors). DB CAS for cross-node correctness.

## 15. Reliability

- Reserved → AVAILABLE TTL sweeper as in base.
- JVM crash: lock state in memory is lost; persistent state (DB) is the source of truth. Restart loads spot status from DB.

## 16. Security
Same as base.

## 17. Extensibility
Lock strategy is itself a Strategy: `ILockStrategy { lockSpot(id), unlockSpot(id) }`. Swap CAS for striped locks per environment.

## 18. Tradeoffs

| Approach | When |
|---|---|
| Lock-free CAS | Low/moderate contention; ample retry headroom |
| Per-spot lock | Easier debugging; smaller scale |
| Striped locks | Balanced — recommended in-process default |
| DB CAS | Multi-node / distributed |

## 19. Interview Discussion

**Q: Why not synchronize the whole `ParkingLot.allocate()`?**
A: Serializes all gates → throughput collapses to 1 allocation at a time.

**Q: How do striped locks pick the stripe?**
A: `stripeIndex = hash(spotId) % N`. Same spot always maps to same stripe.

**Q: How do you measure contention?**
A: Wrap the allocator in a decorator that counts retries / lock-wait time; expose as Prometheus metrics.

**Q: Lock-free CAS retry storm — fix?**
A: Bounded exponential backoff; spend ≤ 5 retries before giving up and surfacing 503 retry-after.

**Q: How would you handle reserving 3 adjacent spots for a truck?**
A: Acquire 3 stripe locks in sorted order; verify all 3 still AVAILABLE; reserve atomically. If any fails, release all.

## 20. Evolution Roadmap

**v1** — single-process striped locks.
**v2** — DB CAS for multi-instance.
**v3** — sharded by floor; Redis-fronted hot cache.
**v4** — predictive pre-reservation using ML.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests
- 1,000 concurrent threads on 100-spot lot → exactly 100 succeed.
- Lock ordering test: multi-spot reservation doesn't deadlock under inverse-order load.
- Backoff bounded — no thread retries indefinitely.
- Stripe size sweep: verify throughput vs contention curve.

## 23. Key Learnings

- **Striped locks** are the right default for in-process multi-threaded inventory.
- **CAS** wins when contention is low; needs measurement under load.
- **Lock ordering** is the deadlock antidote — sort by canonical key.
- **Distributed correctness** is the DB's job; don't try to coordinate JVMs in memory.
