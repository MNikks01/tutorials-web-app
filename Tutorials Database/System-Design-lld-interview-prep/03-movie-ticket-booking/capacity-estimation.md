# Movie Ticket Booking — Capacity Estimation

## Assumptions

- Country-scale operator (India): 100 M registered users; 10 M MAU; 1 M DAU.
- ~3 K cinemas × ~5 screens × ~5 shows/day = ~75 K shows/day; ~200 seats/screen × 5 shows = ~1 K show-seats/screen/day.
- Average user: 2 bookings/month.
- Average booking: 2.5 seats.

## Daily Throughput

```
Bookings/day        = 10 M MAU × 2/month / 30 ≈ 666 K bookings/day
Seats sold/day      = 666 K × 2.5 ≈ 1.67 M seats/day
Layout reads/day    = 666 K × 8 (browse:buy ratio) ≈ 5.3 M reads/day
Search reads/day    = 1 M DAU × 5 searches ≈ 5 M searches/day
```

## Peak Traffic

Big premiere (e.g., Avatar): 5× normal day in a 2-hour evening window.

```
Peak bookings       = 666 K × 5 × (2/24) = 277 K/peak-hour ≈ 77 booking writes/sec
Peak hold attempts  = 77 × 3 (success ratio ~33% on hot show) ≈ 230 attempts/sec
Peak layout reads   = 5.3 M × 5 × (2/24) = 2.2 M/peak-hour ≈ 612 reads/sec (mostly Redis)
```

## RPS / QPS

| Operation | Peak rps | Notes |
|---|---|---|
| `POST /bookings/hold` | 230 | CAS-heavy |
| `POST /bookings/{id}/pay` | 80 | One PSP call each |
| `POST /webhooks/psp` | 80 | Inbound from PSP |
| `GET /shows/{id}/seats` | 612 → ~30 to DB (95% cache hit) | Redis-first |
| `GET /cities/{id}/cinemas` | 200 → ~10 to DB | CDN-cached |
| Background TTL sweeper | 1 query / 30 s | Negligible |

## Writes / Reads

| | Peak |
|---|---|
| Writes/sec | ~300 (hold attempts + bookings + show_seats updates) |
| Reads/sec | ~700 (mostly served from Redis) |

A Postgres primary handles 3K writes/sec comfortably; we're an order of magnitude under.

## Storage Requirements

| Table | Size/row | Rows/day | Daily growth |
|---|---|---|---|
| `bookings` | ~500 B | 666 K | 333 MB/day |
| `show_seats` | ~250 B | 1 M (new shows/day × seats) | 250 MB/day |
| `payments` | ~300 B | 666 K | 200 MB/day |
| `tickets` | ~200 B | 666 K | 133 MB/day |
| `outbox_events` | ~500 B | 2 M (events) | 1 GB/day |

**Annual operational growth:** ~700 GB/year. Outbox events are pruned after publication (24 h retention) → effective long-term is ~250 GB/year.

After 5 years: ~1.25 TB hot. Tier old bookings (> 18 months) to cold storage.

## Network Bandwidth

| Path | Peak |
|---|---|
| API ingress | 2 KB × 700 rps = 1.4 MB/s |
| Egress (layout JSON) | 8 KB × 600 rps = 4.8 MB/s |
| PSP webhooks | 1 KB × 80 rps = 80 KB/s |

Total: ~10 MB/s at peak. Modest.

## Cache Size

Redis:
- Per-show layout (1-s TTL): 75 K shows × 8 KB = 600 MB hot working set.
- Active holds: 230 rps × 600 s × 200 B = ~28 MB.
- Idempotency cache: 80 rps × 86 400 s × 1 KB = ~7 GB (24 h TTL).
- Session cache: 1 M DAU × 1 KB = 1 GB.

Total: ~9 GB. A single `cache.r6g.xlarge` (26 GB) works; cluster mode for headroom and HA.

## Memory Requirements

Per API node:
- Stateless app: 512 MB.
- DB connection pool, framework: 256 MB.

A 1 GB node × 20 instances handles peak easily (35 rps/instance).

## Worked Scale-Up

| Tier | Bookings/day | Topology |
|---|---|---|
| Startup | 10 K | Single PG + small Redis |
| Regional | 100 K | PG primary + 2 read replicas + Redis cluster |
| National (this case) | 666 K | PG sharded by `show_id`, Redis cluster, CDN |
| Global | 10 M | Per-region clusters + cross-region replication for users/movies |

## Summary

- **Read-heavy** (5:1 reads:writes) — Redis is the workhorse.
- **Burstable** during premieres (5×–10× spike). Auto-scale API tier; pre-warm Redis.
- **Storage is modest** (~700 GB/yr); transactional store stays on Postgres for years.
- **The bottleneck is contention** during premieres, not throughput. Redis Redlock + waiting-room admission handle that.
