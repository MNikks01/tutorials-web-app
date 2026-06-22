# Meeting Room Scheduler — Capacity Estimation

## Assumptions

- 1 M users; 200 K DAU.
- 100 K rooms across 1,000 buildings.
- Average user: 5 meetings/day.
- Calendar views: 20 per DAU/day.

## Daily Throughput

```
Meeting creates/day      = 200 K × 5 × 0.3 (30% are creates vs reads of existing) ≈ 300 K
Calendar reads/day       = 200 K × 20 = 4 M
Slot suggestions/day     = 200 K × 2 = 400 K
RSVP responses/day       = 300 K × 4 (avg attendees) = 1.2 M
```

## Peak Traffic

Work hours (9 AM IST window for India-heavy population): 3× the average rate.
```
Peak meeting creates/sec = 300 K × 3 / 86400 ≈ 10 rps
Peak calendar reads/sec  = 4 M × 3 / 86400  ≈ 140 rps
Peak slot suggestions/sec = 400 K × 3 / 86400 ≈ 14 rps
```

## RPS Summary

| Op | Peak rps | Notes |
|---|---|---|
| `POST /meetings` | 10 | DB EXCLUDE constraint |
| `GET /calendar` | 140 | Heavily cached |
| `POST /slots/suggest` | 14 | Compute-heavy |
| `POST /rsvp` | 40 | Light DB update |

## Writes / Reads

- Writes/sec peak: ~60.
- Reads/sec peak: ~200 (with cache: ~30 to DB).

A single Postgres instance handles this trivially.

## Storage

| Table | Row size | Rows/day | Daily growth |
|---|---|---|---|
| `meetings` | ~400 B | 300 K | 120 MB |
| `attendees` | ~80 B | 1.2 M | 96 MB |
| `recurrences` | ~150 B | 50 K (only recurring) | 7.5 MB |
| `meeting_occurrences` | ~80 B | (materialized 90d) | ~50 GB total, stable |

**Annual growth:** ~80 GB/year. After 5 years: ~400 GB hot. Manageable.

## Network Bandwidth

| Path | Peak |
|---|---|
| API ingress | 1.5 KB × 200 = 300 KB/s |
| Egress (calendar JSON) | 10 KB × 140 = 1.4 MB/s |

Total: ~2 MB/s. Negligible.

## Cache Size

Redis:
- Per-user calendar week cache: 200 K × 10 KB = 2 GB.
- Per-room interval tree cache: 100 K rooms × 2 KB = 200 MB.
- Slot-suggestion result cache (short TTL): ~500 MB.

Total: ~3 GB. A single r6g.large suffices; cluster for HA.

## Memory

API tier: 1 GB per node × 10 instances at peak.

## Worked Scale

| Tier | Users | Topology |
|---|---|---|
| Startup | 10 K | Single PG, no Redis |
| Mid | 100 K | PG primary + replica, Redis |
| Enterprise (this case) | 1 M | PG sharded by building, Redis cluster |
| Hyperscale | 100 M+ | Per-region PG + global metadata; per-user calendar microservice |

## Summary

- **Read-dominated** (10:1).
- **Storage manageable**; the only growth concern is materialized occurrences (cap at 90 days hot, lazy-compute beyond).
- **Compute hot path** is slot suggestion — cache aggressively per `(attendee set, window)`.
- **Postgres EXCLUDE constraint** does the safety-critical work at the DB level.
