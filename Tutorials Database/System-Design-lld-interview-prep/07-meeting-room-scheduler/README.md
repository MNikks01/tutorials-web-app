# Meeting Room Scheduler (Google Calendar-style)

> Companies: Google, Microsoft, Atlassian, Salesforce. Tests interval data structures, recurrence rules, and conflict detection.

## 1. Problem Statement

Design a system to schedule meetings in rooms across buildings. Support single + recurring meetings, conflict detection, suggested time slots, attendee management with availability, and time-zone correctness.

**Constraints:** 100 K rooms, millions of users, no double-booking, recurrence per RFC 5545.
**Assumptions:** users have personal calendars; rooms are reservable resources; time is stored as UTC with explicit time zones at the boundary.

## 2. Requirement Gathering

### Functional
- CRUD meetings: title, time range, room, attendees.
- Recurrence (daily/weekly/monthly/custom) with exceptions.
- Conflict detection for room and attendees.
- Suggest free slots for a group + duration.
- Send invites (accept/decline/tentative).
- Cancel + edit (single occurrence or series).
- Time-zone-aware display.

### Non-Functional
- Conflict-check p99 < 100 ms.
- No double-booked rooms under load.
- 99.95% uptime.

### Extended
- Resource categories (TV, video bridge, capacity).
- Room equipment search.
- Room utilization analytics.
- Integration with Zoom/Teams.

### Out of Scope
- Email delivery (use a separate notification service).
- Calendar federation with external providers.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | Calendar owner |
| **Building** | Container of rooms |
| **Room** | Reservable resource (capacity, equipment) |
| **Meeting** | A scheduled event (title, time range, organizer, room, attendees) |
| **RecurrenceRule** | RFC 5545 RRULE; generates occurrences |
| **MeetingOccurrence** | A single instance of a recurring meeting |
| **Attendee** | userId + RSVP status |
| **AvailabilityCalendar** | Per-user / per-room availability view |
| **ConflictDetector** | Service finding conflicts |
| **SlotSuggester** | Finds free intervals satisfying constraints |

## 5. Domain Model

Meetings are stored as a **series** with a recurrence rule, plus zero or more **exceptions** (skipped or modified occurrences). For conflict detection, we expand recurrences into concrete instances over the query window (interval tree per room or per user).

Time is **always UTC** in storage. The user's time zone is metadata for display. DST is handled by storing the original local time + zone for "wall-clock recurrence" semantics.

A **suggested-slot** query asks: given a set of attendees + a room category + a duration, find slots where everyone is free and a compatible room is free.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Meeting status:
```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    SCHEDULED --> RESCHEDULED: edit
    RESCHEDULED --> SCHEDULED
    SCHEDULED --> CANCELLED: cancel
    SCHEDULED --> COMPLETED: time passed
    CANCELLED --> [*]
    COMPLETED --> [*]
```

Attendee RSVP:
```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ACCEPTED
    PENDING --> DECLINED
    PENDING --> TENTATIVE
    ACCEPTED --> TENTATIVE
    TENTATIVE --> ACCEPTED
    DECLINED --> ACCEPTED
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `IRecurrenceRule` (Daily/Weekly/Monthly/Custom) | Pluggable expansion. |
| **Iterator** | `RecurrenceRule.iterate(window)` | Lazy generation of occurrences. |
| **Composite** | Recurring meeting + exceptions | Conceptually a tree (series + per-occurrence overrides). |
| **Specification** | `ISlotSpec` (attendees, duration, capacity, equipment) | Compose constraints. |
| **Observer** | Notifications on create/update/cancel | Decouple invite/email. |
| **Builder** | `Meeting.Builder()` | Many optional fields. |
| **Strategy** | `IConflictDetector` (linear / interval-tree / segment-tree) | Optimize by data size. |

## 12. SOLID

- **SRP**: `ConflictDetector` only finds conflicts; `SlotSuggester` only suggests.
- **OCP**: new recurrence rules implement `IRecurrenceRule`.
- **LSP**: every recurrence iterator yields ordered, non-overlapping occurrences.
- **ISP**: `IRoomQuery` for reads vs `IRoomMutate` for writes.
- **DIP**: services depend on `IAvailabilityRepository`, not on Postgres.

## 13. Concurrency Handling

The hazard: two organizers book the same room for overlapping times.

**Solution:**
- **DB unique constraint** via PostgreSQL `EXCLUDE USING gist` with `tstzrange &&` operator → no two non-cancelled bookings on the same room overlap in time.
- **Pessimistic lock** on room: `SELECT * FROM rooms WHERE id=$1 FOR UPDATE` then re-check no conflicts before insert.
- **Optimistic check then insert**: rely on the EXCLUDE constraint; on conflict, retry suggestion.

For attendees (no exclusive constraint), conflicts are warnings, not blockers — attendees may double-book themselves.

Recurring expansions are computed in the application layer with caching per (rule, window).

## 14. Scalability

- Shard by `building_id` (rooms) and `user_id` (calendars).
- Per-room interval tree cached in Redis for hot rooms.
- Async expansion of recurrences into materialized occurrences for the next 90 days; on-the-fly beyond.
- Read-heavy: a calendar view = many overlapping range queries.

## 15. Reliability

- Idempotent invite creation via `idempotencyKey`.
- Outbox for invite emails / notifications.
- Lost RSVP doesn't corrupt the calendar; redelivery via webhook.
- Daily reconciliation: every materialized occurrence should match the rule.

## 16. Security

- OAuth + JWT.
- Calendar visibility ACL: PUBLIC / FREE_BUSY / PRIVATE.
- Room booking RBAC (some rooms restricted to certain groups).
- Auditing on edits to recurring series.

## 17. Extensibility

- Equipment search → new specification + index.
- AI-suggested slots → wrap `SlotSuggester` with ML scorer.
- External calendar import → `IExternalCalendarAdapter`.
- Room voting / round-robin → new allocation strategy.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Postgres EXCLUDE constraint | App-side check | DB enforcement guarantees correctness regardless of bugs |
| Materialize 90 days of occurrences | Always compute on the fly | Read perf wins; storage cheap |
| Store UTC + zone | Store local time only | UTC is portable; zone metadata preserves wall-clock recurrence |
| Per-room interval tree | Single global tree | Locality of reference; bounded size |

## 19. Interview Discussion

**Q: How do you prevent double-booking a room?**
A: Postgres `EXCLUDE USING gist (room_id WITH =, time_range WITH &&) WHERE status <> 'CANCELLED'`. Insert fails on overlap.

**Q: How do recurring meetings work with DST?**
A: Store local time + zone; expand using zoneinfo. "9 AM every weekday" remains 9 AM local even when DST shifts.

**Q: Suggest meeting times for 10 attendees?**
A: For each attendee, fetch busy intervals in the window. Merge with sweep-line. Subtract from working hours. Intersect across attendees (interval intersection). Filter by duration; rank.

**Q: How do you scale conflict checks?**
A: Per-room interval tree in Redis; rebuild on writes; range query is O(log n + k).

**Q: How do recurrence exceptions work?**
A: `meeting_exceptions` table keyed by `(seriesId, originalStartAt)`. Lookup during expansion; replace or remove that occurrence.

**Q: What about cross-time-zone display?**
A: All storage UTC; on read, convert per user's profile zone.

**Q: How do you handle "meeting moved by 5 min"?**
A: Two options: edit the series (affects future) or edit a single occurrence (creates exception). Both are first-class APIs.

## 20. Evolution Roadmap

**v1** — single building, single time zone, no recurrence.
**v2** — recurrence + exceptions, attendees, slot suggestion.
**v3** — multi-region, equipment search, integrations.
**v4** — AI-suggested slots, smart room assignment, predictive utilization.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Conflict detection: overlapping intervals flagged; back-to-back not.
- EXCLUDE constraint prevents double-book at DB.
- Daily recurrence expands correctly over a 7-day window.
- Exception removes a single occurrence.
- DST transition: "9 AM daily" stays 9 AM local.
- Slot suggester returns intersect of all attendees' free times.
- Single-occurrence edit creates exception, doesn't break series.

## 23. Key Learnings

- Time = UTC in storage; zone is display metadata.
- Recurrence is a rule, not a list; expand lazily per window.
- DB constraints are your friend — Postgres `EXCLUDE` makes double-booking impossible.
- Interval tree is the right structure for fast availability queries.
- Display correctness across zones is half the bug surface.
