# Wallet System — Capacity Estimation

## Assumptions

- 200 M wallets registered; 50 M MAU; 5 M DAU.
- Average 3 transactions/DAU/day (top-up + transfer + pay).
- Statement views: 5 per DAU/day.
- Sale events (Big Billion Days, Diwali) → 10× spike.

## Daily Throughput

```
Transactions/day        = 5 M × 3            = 15 M
Ledger entries/day      = 15 M × 2.5 (avg)   = ~37.5 M
Statement reads/day     = 5 M × 5            = 25 M
Balance reads/day       = 5 M × 30 (multiple app screens) ≈ 150 M
```

## Peak Traffic

```
Peak txns/sec           = 15 M × 10 / 86400 ≈ 1,736 rps
Peak ledger writes/sec  = 1,736 × 2.5       ≈ 4,340 writes/sec
Peak balance reads/sec  = 150 M × 10 / 86400 ≈ 17,361 rps  (mostly Redis)
```

## RPS / QPS Summary

| Op | Peak rps | Notes |
|---|---|---|
| `POST /transfer` | ~600 | Pessimistic-locked |
| `POST /topup` | ~600 | Async via rail |
| `POST /pay` | ~500 | Same as transfer |
| `GET /balance` | 17 K | Redis-served, ~5% to DB → 850 rps |
| `GET /statement` | 1.5 K | Paginated, indexed |
| Webhooks in | 1 K | Async |

## Per-Shard Math

A single Postgres node sustains ~5K writes/sec; the ledger needs 4.3 K at peak. Add safety margin: shard 4 ways → ~1.1 K writes/sec/shard.

Per-account TPS ceiling: ~100 (row lock contention). High-volume merchant accounts must split into sub-accounts.

## Storage

| Table | Row size | Rows/day | Daily growth |
|---|---|---|---|
| `ledger_entries` | ~200 B | 37.5 M | 7.5 GB/day |
| `transactions` | ~500 B | 15 M | 7.5 GB/day |
| `holds` | ~200 B | 5 M (turnover) | ~ steady state |
| `accounts` | ~150 B | 0 (in-place updates) | 0 |
| `outbox_events` | ~500 B | 30 M | 15 GB/day (24 h TTL) |

**Annual growth (ledger + txns):** ~5.4 TB/year. After 7 years (regulatory retention): ~38 TB.

Tier > 18 months to cold storage (S3 + Parquet). Hot: ~10 TB.

## Network Bandwidth

| Path | Peak |
|---|---|
| API ingress | 2 KB × 4 K rps = 8 MB/s |
| Egress | 5 KB × 18 K rps = 90 MB/s (mostly Redis-backed) |
| Inter-shard saga events | 500 B × 200 rps = 100 KB/s |

Total: ~100 MB/s peak. Comfortable.

## Cache Size

Redis:
- Account balance: 50 M MAU × 200 B = 10 GB.
- Idempotency keys: 4 K rps × 86400 × 200 B = ~70 GB (24 h TTL) — split across cluster.
- Session: 5 M DAU × 1 KB = 5 GB.

Cluster: 8 × `cache.r6g.xlarge` (26 GB each) = 208 GB; gives room for hot accounts + idempotency.

## Memory

API tier: 2 GB per node × 50 instances during peak.
Background tier (sweeper, reconciler): smaller.

## Scaling Topology

| Tier | Wallets | Topology |
|---|---|---|
| Startup | 100 K | Single PG + Redis |
| Mid | 5 M | PG primary + 2 replicas, Redis cluster, regional |
| Large (this case) | 50 M | PG sharded by wallet_id (4 shards), Redis cluster, multi-AZ, outbox relay |
| PayPal-scale | 500 M+ | Per-region clusters, multi-master, dedicated FX/rails services |

## Summary

- **Write-heavy** by ledger standards (2:1 writes:read at peak when discounting Redis).
- **Sharding by wallet_id** is the key scalability lever.
- **Reconciliation jobs** scale linearly with ledger size — run per-shard nightly.
- **Cold storage** handles regulatory retention; hot working set stays under 10 TB.
- **Hot accounts** (merchant accounts) are the per-row throughput limit — split via sub-accounts.
