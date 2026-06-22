# Hotel Reservation System

> Companies: Booking, Expedia, Airbnb, Marriott, OYO. Tests inventory by date range + availability calendars.

## 1. Problem Statement

Search hotels by location/date/guests; show available room types; reserve a room for date range; modify/cancel per policy; handle multi-property chains and inventory by date.

**Constraints:** millions of properties; per-property per-day-per-room-type inventory; no double-booking; cancellation policies vary by rate plan.

## 2. Requirement Gathering

### Functional
- Search: city/lat-lng + check-in/out + guests + filters.
- Reserve room nights with rate plan.
- Modify dates / cancel per policy.
- Multi-room single reservation.
- Guest profiles / loyalty.

### Non-Functional
- Search p99 < 300 ms.
- No double-booking under load.
- 99.95% uptime.

### Extended
- Dynamic pricing (revenue management).
- Channel manager sync (Booking, Expedia, GDS).
- Group bookings (events, weddings).

### Out of scope
- Property management system (PMS) internals.
- Housekeeping operations.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Property** | Hotel record (name, address, geo, amenities) |
| **RoomType** | Class within property (King, Twin, Suite) |
| **RatePlan** | Pricing + cancellation rules + meal plan |
| **InventoryDay** | (propertyId, roomTypeId, date) → available count |
| **Reservation** | (guestId, property, roomType, ratePlan, dateRange, status) |
| **Guest** | Customer profile |
| **CancellationPolicy** | Refund-percent schedule |

## 5. Domain Model

Inventory keyed by `(propertyId, roomTypeId, date)`. Reserving a room for 3 nights decrements 3 rows. Cancellation increments them back.

Rate plans encapsulate (per-night price, cancellation policy, meal inclusion, deposit required).

Reservation lifecycle includes `HOLD → CONFIRMED → CHECKED_IN → CHECKED_OUT → CANCELLED`.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

```mermaid
stateDiagram-v2
    [*] --> HOLD
    HOLD --> CONFIRMED: paymentSucceeded
    HOLD --> EXPIRED: timeout
    CONFIRMED --> CHECKED_IN: arrival
    CHECKED_IN --> CHECKED_OUT: departure
    CONFIRMED --> CANCELLED: per policy
    HOLD --> CANCELLED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Strategy** | `IPricingStrategy`, `ICancellationPolicy`, `IInventoryAdapter` |
| **Factory** | `ReservationFactory.fromSearch(...)` |
| **Saga** | Hold → Pay → Confirm |
| **Decorator** | Channel-manager fan-out on inventory write |
| **Specification** | Search filters (amenities, price, rating) |

## 12. SOLID
- SRP: separate `Searcher`, `Reserver`, `Pricer`.
- OCP: new rate plans = new strategy.
- DIP: depend on `IInventoryAdapter` not on Postgres directly.

## 13. Concurrency

For 3-night stay:
```sql
UPDATE inventory_days
SET sold = sold + 1, version = version + 1
WHERE property_id=$1 AND room_type_id=$2 AND date BETWEEN $3 AND $4
  AND available - sold - held >= 1
RETURNING date;
```
Verify rowcount == nights. Otherwise rollback.

Use Postgres SERIALIZABLE or row locks (`FOR UPDATE`) to prevent phantom reads.

## 14. Scalability

- Read-heavy (search >> book). ElasticSearch / Solr over property metadata.
- Inventory writes per booking ~ 1–14 (number of nights).
- Shard inventory by property_id.
- Channel-manager async via Kafka.

## 15. Reliability

- Idempotency on `POST /reservations`.
- Outbox to channel managers.
- Reconciliation against PMS daily.

## 16. Security

- PCI: PSP-tokenized cards.
- ID documents encrypted at rest.
- RBAC for hotelier portal.

## 17. Extensibility

- New rate plans → strategy.
- Channel managers → adapters.
- Loyalty → decorator on pricing.
- Group bookings → multi-room reservation with shared bill.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Daily inventory rows | Per-room rows | Daily is denser, easier multi-night CAS |
| Hold 15 min | Longer | UX standard |
| Rate plan in reservation | Lookup by id | Snapshot price; immune to plan changes |

## 19. Interview Discussion

**Q: How do you prevent double-booking for a 3-night stay?**
A: Multi-row CAS over date range; transaction with row locks; verify all nights decremented.

**Q: How do rate plan changes affect existing bookings?**
A: Snapshot the price at reservation creation. Plan changes affect new bookings only.

**Q: How do you handle property going offline?**
A: Mark property `INACTIVE`; existing bookings honored or refunded per policy.

**Q: How do you sync inventory across channels (Booking, Expedia)?**
A: Channel manager service consumes inventory events; pushes deltas to each channel API. Pull semantics: each channel polls inventory snapshots.

## 20. Evolution Roadmap

**v1** — single property, fixed pricing.
**v2** — multi-property, rate plans, channel manager.
**v3** — dynamic pricing, loyalty, group bookings.
**v4** — chain-wide revenue management, ML demand forecasting.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- 3-night reserve decrements 3 days.
- Cancel restores all days.
- Concurrent overlapping bookings (last room) → one wins.
- Modify dates: rebalances inventory atomically.

## 23. Key Learnings

- Date-range inventory = multi-row CAS.
- Rate plan snapshot in reservation avoids price drift.
- Channel managers are a sync subsystem — async outbox keeps it loose.
