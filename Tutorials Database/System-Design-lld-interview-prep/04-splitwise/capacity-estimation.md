# Splitwise — Capacity Estimation

## Assumptions

- 50 M registered, 5 M MAU, 500 K DAU.
- Average user in 3 groups; average group has 5 members.
- 2 expenses added per active group per day.
- App opens balances view ~10×/day.

## Daily Throughput

```
Active groups/day   ≈ 500 K DAU × 3 / 5 (since 1 expense seen by multiple members) ≈ 300 K
Expenses/day        ≈ 300 K × 2 ≈ 600 K
Balance reads/day   ≈ 500 K × 10 ≈ 5 M
Settlements/day     ≈ 600 K / 10 (settlements ~1:10 of expenses) ≈ 60 K
```

## Peak Traffic

Weekend & holiday spikes ~3×.
```
Peak expenses/sec   = 600 K × 3 / 86400 ≈ 21/sec
Peak reads/sec      = 5 M × 3 / 86400 ≈ 174/sec  (Redis-served)
```

## RPS / QPS

| Op | Peak rps | Notes |
|---|---|---|
| `POST /expenses` | 21 | Transactional |
| `POST /settlements` | 2 | |
| `GET /balances` | 174 | ~95% cache hit → 9 rps to DB |
| `GET /expenses` (feed) | 60 | Paginated |
| `POST /simplify` | 1 | Per-group lock, rare |

## Writes / Reads

Writes/sec peak ≈ 25. Reads/sec peak ≈ 230 (mostly cache).
A single Postgres node easily handles 25 writes/sec.

## Storage

| Table | Row size | Rows/day | Growth/day |
|---|---|---|---|
| `expenses` | ~300 B | 600 K | 180 MB |
| `splits` | ~100 B | 600 K × 5 = 3 M | 300 MB |
| `balances` | ~150 B | ~stable | 0 (in-place updates) |
| `settlements` | ~200 B | 60 K | 12 MB |

**Annual growth:** ~180 GB/year. After 5 years: ~900 GB hot. Tier old expenses (> 2 years) to cold S3.

## Network Bandwidth

| Path | Peak |
|---|---|
| API ingress | 1.5 KB × 230 = ~350 KB/s |
| Egress (balance JSON) | 5 KB × 174 = ~870 KB/s |

Total: ~1.5 MB/s. Trivial.

## Cache Size

Redis:
- Per-group balance cache: 300 K active groups × 2 KB = ~600 MB.
- Per-user aggregate cache: 5 M users × 1 KB = ~5 GB.
- Session/idempotency: ~1 GB.

Total: ~7 GB. A `cache.r6g.large` (13 GB) covers it; cluster for HA.

## Memory

API node: 512 MB ample. 10 nodes behind LB easily handle peak.

## Worked Scale-Up

| Tier | MAU | Topology |
|---|---|---|
| Startup | 100 K | Single PG, no Redis |
| Mid | 5 M (this case) | PG + replica, Redis cluster |
| Large | 50 M | PG sharded by `group_id`, regional Redis clusters |

## Summary

- Read-dominated (~10:1).
- Writes are tiny — well below any DB ceiling.
- Storage is the long-term concern; cold-tier after 2 years.
- The hard part is **correctness**, not scale: ledger consistency + simplification.
