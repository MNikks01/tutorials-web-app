# Car Rental System

> Companies: Hertz, Enterprise, Zoomcar, Turo, Avis. Tests vehicle inventory by location + date, condition tracking, drop-off logistics.

## 1. Problem Statement

Rent cars from physical locations (or peer-owned) for date ranges. Each vehicle is unique (not interchangeable beyond category). Track location, condition, mileage; handle one-way (different drop-off) rentals; insurance options.

## 2. Requirement Gathering

### Functional
- Search by pickup location + date range + category.
- Reserve specific vehicle or category (assigned at pickup).
- One-way rentals across cities.
- Insurance + add-ons.
- Damage/condition recording at pickup and drop-off.
- Mileage + fuel tracking.

### Non-Functional
- No double-booking of a specific vehicle.
- Search p99 < 300 ms.

### Extended
- Hourly rentals (Zoomcar-style).
- Peer-to-peer (Turo).
- Surge pricing on weekends.

### Out of scope
- Vehicle maintenance ops.
- Driver verification details.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Location** | Pickup/drop-off branch (city, address, hours) |
| **Vehicle** | Specific car (vin, category, currentLocation, status) |
| **VehicleCategory** | Class (Economy, SUV, Luxury) |
| **Reservation** | (vehicleId or category, pickupLoc, dropoffLoc, dateRange, addOns) |
| **Inventory** | (locationId, categoryId, date) → available count (for category-level reservations) |
| **VehicleAvailability** | (vehicleId, date) → bool (for specific-vehicle reservations) |
| **RentalAgreement** | Signed at pickup; captures odometer, fuel, damage |
| **Insurance** | Plan attached to reservation |

## 5. Domain Model

Two reservation modes:
1. **Category-level** (industry default): "midsize SUV at JFK on July 15". Counter-based inventory.
2. **Specific-vehicle** (peer-to-peer): "this 2022 Tesla Model 3". Per-vehicle availability bitmap.

Vehicle movement: starts at a location; one-way rentals leave it elsewhere. Daily reposition job balances inventory.

Damage tracking is **before** and **after**: photos + condition checklist at pickup, same at drop-off; deltas → damage claim.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> RESERVED
    RESERVED --> PICKED_UP: customer arrives
    PICKED_UP --> RETURNED: drop off
    RESERVED --> CANCELLED
    RETURNED --> CLOSED: invoice settled
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | Reservation mode (category vs specific), Pricing, Insurance |
| **State** | Reservation + vehicle lifecycle |
| **Composite** | Add-ons + insurance on top of base rate |
| **Adapter** | Damage assessment service (AI vs manual) |

## 12. SOLID
Standard.

## 13. Concurrency
- Category-mode: same date-range CAS as Hotel.
- Specific-vehicle mode: `UPDATE vehicle_availability SET reserved_by = $1 WHERE vehicle_id = $2 AND date BETWEEN $3 AND $4 AND reserved_by IS NULL`.

## 14. Scalability
- Shard by location (branch) for inventory.
- Vehicle catalog is small enough for single index.

## 15. Reliability
- Idempotent reservation.
- Vehicle movement events via outbox.

## 16. Security
- Driver license verification via 3rd party.
- Damage photos in S3 with signed URLs.

## 17. Extensibility
- Hourly rentals → minute-granularity inventory bitmap.
- Peer-to-peer → ownerId on vehicle; payouts.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Category-level default | Specific-vehicle | Operationally simpler; vehicles fungible within category |
| Daily granularity | Hourly | Daily fits classic rental UX |

## 19. Interview Discussion

**Q: How do you handle one-way rentals?**
A: Reservation records pickup + dropoff locations. After return, vehicle's currentLocation = dropoff. Reposition job balances fleet.

**Q: How do you bill damage?**
A: Compare pickup and drop-off condition records. Authorize hold on card at pickup; charge against it after assessment.

**Q: How do you support peer-to-peer (Turo)?**
A: Add `ownerId` to vehicle; reservations split fees: platform commission + owner payout via Wallet.

**Q: How does category-vs-specific reservation differ at booking?**
A: Specific-vehicle hits the per-vehicle row; category hits the counter row. APIs accept either; service routes to the right strategy.

## 20. Evolution Roadmap

**v1** — category-level, single-region, daily.
**v2** — one-way rentals, insurance, add-ons.
**v3** — peer-to-peer, hourly, surge.
**v4** — ML demand forecasting + automated repositioning.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Category reserve decrements inventory; cancel restores.
- Specific-vehicle reserve flips availability; cancel reverts.
- One-way: vehicle's currentLocation updates on return.
- Damage delta produces charge.

## 23. Key Learnings

- **Two reservation modes** map to different storage shapes.
- **Vehicle is the unit** for peer-to-peer; **category** for big fleets.
- **Damage tracking** is a before/after diff problem.
- **One-way rentals** create a fleet rebalance problem.
