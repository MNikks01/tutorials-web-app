# Recurrent Meeting Scheduler

> Extension of `07-meeting-room-scheduler`. Focus: RFC 5545 RRULE semantics, exceptions, infinite series, DST. Companies: Google, Microsoft, Atlassian.

## 1. Problem Statement

Design the recurrence engine used by a calendar: parse + materialize RRULEs (DAILY/WEEKLY/MONTHLY/YEARLY with BYDAY/BYMONTHDAY/BYSETPOS), handle EXDATE (skipped) and RECURRENCE-ID (overridden) instances, preserve wall-clock time across DST, and bound infinite series for safety.

## 2. Requirement Gathering

### Functional
- Parse RFC 5545 RRULE.
- Expand occurrences in a window.
- Skip / override individual occurrences.
- Edit "this and future" → split series.
- Count-bounded series (`COUNT=10`).
- Date-bounded series (`UNTIL=...`).

### Non-Functional
- Expansion p99 < 20 ms for 1-month window.
- DST-correct.
- Memory bounded for `COUNT=∞ UNTIL=∞` series (max 5 years materialization).

### Out of scope
General calendar — see base problem.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **RRule** | Parsed RFC 5545 rule (freq, interval, byDay, byMonthDay, bySetPos, count, until) |
| **Series** | A meeting template + RRule + EXDATEs + RECURRENCE-IDs |
| **Occurrence** | Concrete instance (startUtc, endUtc, sequenceIndex) |
| **ExceptionDate (EXDATE)** | Skipped occurrence |
| **OverrideOccurrence** | Replacement for a specific occurrence |
| **RRuleIterator** | Lazy generator |
| **WindowExpander** | Materializes occurrences in [start, end] |

## 5. Domain Model

**Wall-clock recurrence**: "every weekday at 9 AM Asia/Kolkata" means 9 AM **local**, even when DST shifts (rare in India; common in US). Store DTSTART as local time + zone; advance in local time using `Intl.DateTimeFormat` or `luxon`.

**Split semantics for "this and future"**: end original series at the occurrence-before-edit; create a new series with the new params.

**Bounding**: every infinite series gets a hard horizon (e.g., 5 years from now). Beyond → recompute on demand.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Series:
```mermaid
stateDiagram-v2
    [*] --> ACTIVE
    ACTIVE --> SPLIT: editThisAndFuture
    ACTIVE --> CANCELLED: cancelAll
    SPLIT --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Iterator** | `RRuleIterator.next()` |
| **Strategy** | `IFreqStepper` (Daily/Weekly/Monthly/Yearly) |
| **Specification** | `BySetPos`, `ByDay`, `ByMonthDay` filters |
| **Memento** | Snapshot the rule on split |
| **Composite** | Series = rule + exceptions + overrides |

## 12. SOLID
- SRP: stepper steps; filter filters; iterator orchestrates.
- OCP: new BYxxx filter = new specification.
- LSP: filters compose; all return bool.

## 13. Concurrency
Read-mostly. Mutations (edit, cancel) serialized per series via row lock.

## 14. Scalability
- Per-user materialized 90-day cache.
- Expansion is CPU-bound; parallelize across requests.
- Multi-tenant: scope cache by `(tenantId, seriesId)`.

## 15. Reliability
- Idempotent edit (use sequenceIndex of target occurrence).
- Audit log of every series mutation.

## 16. Security
ACL inherited from calendar (already covered).

## 17. Extensibility
- New BYxxx clause → new specification.
- New time zone database → load from IANA tzdata.
- Calendar federation (CalDAV) → adapter.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Lazy iterator + 90-day materialization | Pre-materialize all | Bounded memory; latency acceptable |
| Wall-clock local | UTC-only | Users expect "9 AM" to stay 9 AM |
| Split series on "this and future" | Keep one series with discontinuity | Cleaner mental model; easier query |

## 19. Interview Discussion

**Q: Parse `RRULE:FREQ=MONTHLY;BYDAY=2MO`?**
A: "Second Monday of every month". Iterator: each month, find all Mondays, pick index 1 (0-based).

**Q: `RRULE:FREQ=MONTHLY;BYMONTHDAY=31`?**
A: 31st of each month — skip months with no 31st (Feb, Apr, Jun, Sep, Nov).

**Q: DST?**
A: "9 AM daily" with DST: in spring-forward, 2 AM jumps to 3 AM — but 9 AM is unaffected (it's local). Iterator advances in local time, then converts to UTC on emission.

**Q: How do "this and future" edits work?**
A: End old series at `recurrenceId - 1 occurrence`. Insert new series starting at `recurrenceId` with new params.

**Q: How do you bound infinite series?**
A: Hard cap at 5 years. Beyond → client re-queries with later window.

**Q: Performance for "show next 30 days for user with 100 series"?**
A: Per-series iterator, 100 × ~30 occurrences = 3,000 emissions ≈ 5 ms.

## 20. Evolution Roadmap

**v1** — RFC 5545 core, EXDATE, single-occurrence override.
**v2** — RECURRENCE-ID overrides, "this and future" splits, BYSETPOS.
**v3** — CalDAV import, ML conflict suggestion.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Daily 5 days expanded correctly.
- Weekly BYDAY=MO,WE,FR over 2 weeks → 6 occurrences.
- Monthly BYMONTHDAY=31 skips Feb.
- BYDAY=2MO (second Monday) correct.
- EXDATE skips specific instance.
- RECURRENCE-ID overrides time of one occurrence.
- COUNT=5 stops at 5.
- DST: 9 AM local stays 9 AM across spring-forward.

## 23. Key Learnings

- RFC 5545 is the standard — implement the subset you need.
- Wall-clock semantics dominate user expectations.
- Bounded materialization caps memory; lazy expansion handles "infinite".
- Split-on-edit is cleaner than discontinuous series.
