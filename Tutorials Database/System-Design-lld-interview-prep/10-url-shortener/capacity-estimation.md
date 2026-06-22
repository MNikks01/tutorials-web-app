# URL Shortener — Capacity Estimation

## Assumptions

- 500 M aliases stored over time.
- 100 M aliases active (rest expired/deleted).
- 100 M new aliases/year (~3 / sec average).
- 100:1 read:write ratio at the URL level.
- Average alias has 200 clicks lifetime; some viral aliases get millions.

## Daily Throughput

```
New aliases/day      = 100 M / 365             ≈ 274 K
Redirects/day        = 274 K × 200 / 30        = ~1.8 M lifetime-spread per day
  but live: viral content drives daily spikes; assume average operational redirects = 100 M/day
Redirect peak factor = 5× average (viral)
```

## Peak Traffic

```
Peak redirects/sec   = 100 M × 5 / 86400        ≈ 5,787 rps  (with viral spikes 50K rps)
Peak creates/sec     = 274 K × 3 / 86400        ≈ 10 rps
Peak analytics       = 100 M / 86400            ≈ 1,157 events/sec
```

## RPS / QPS Summary

| Op | Peak rps | Notes |
|---|---|---|
| Redirect (GET /alias) | 5,800 (50K spikes) | CDN-cached; ~5% origin |
| Origin redirect | 290 (2,500 in viral spike) | Redis-served; ~0.5% to DB |
| Create (POST /urls) | 10 | Trivial |
| Analytics ingest | 1,157 | Kafka-buffered |
| Dashboard reads | 100 | Cached/rolled-up |

## Writes / Reads

- DB writes/sec at peak: ~15 (creates + sweeper updates).
- DB reads/sec at peak: ~30 (mostly cache misses).
- Redis ops/sec: ~10,000 (GET/SET).

A single Postgres node handles 30 reads/sec without breaking a sweat.

## Storage

| Table | Row size | Rows | Storage |
|---|---|---|---|
| `urls` | ~400 B (longUrl is bulk) | 500 M | 200 GB |
| `click_events` | ~150 B | 30 B (over years; raw retention 90 d) | 13.5 TB raw active |
| `click_daily` | ~50 B | (aliases × days active) ~10 B rows over years | 500 GB |

Hot working set: ~250 GB (active URLs + 90 d clicks).
Cold storage: TB-scale; tier to ClickHouse or S3 Parquet.

## Network Bandwidth

| Path | Peak |
|---|---|
| Redirect ingress (after CDN) | 0.5 KB × 290 rps = 145 KB/s |
| Redirect egress | 0.5 KB × 290 = 145 KB/s |
| Analytics ingest | 200 B × 1,157 rps = 230 KB/s |
| CDN bandwidth | very high — but at the edge |

Origin bandwidth is trivial.

## Cache Size

Redis:
- Hot aliases (top 1% × 100 M × 500 B) = 500 GB — too much for memory.
- Realistic LRU: top 10 M aliases × 500 B = 5 GB. Cluster across 2–4 nodes.
- Daily click counters: 100 K hot aliases × 50 B = 5 MB.
- Idempotency: small.

Cluster: 4 × `cache.r6g.large` (13 GB each).

## Memory

API tier: 500 MB per node × 20 nodes for redirect path. Stateless.
Edge: CDN nodes are managed; origin auto-scales.

## Counter Math

- 62^7 = ~3.5 trillion aliases (7-char). Enough for centuries.
- Each node reserves 100K → 1 sequence call per 100K mints.
- Global write to `alias_counter` ≈ 3 / sec / 100K = 0.00003 rps. Trivial.

## Worked Scale

| Tier | Active aliases | Redirects/day | Topology |
|---|---|---|---|
| Startup | 1 M | 100 K | Single PG + Redis |
| Mid | 10 M | 10 M | PG + replica + Redis cluster + CDN |
| Large (this case) | 100 M | 100 M | PG sharded by alias prefix, multi-region Redis, full CDN |
| Bit.ly-scale | 1 B+ | 1 B+ | DynamoDB / Cassandra + ClickHouse + multi-region |

## Summary

- **CDN handles the bulk of redirect traffic.** Origin gets only the long tail.
- **Writes are tiny** — counter + base-62 is essentially free.
- **Hot storage is modest** at this scale; click events are the bulk.
- **Per-node range allocation** keeps mints from becoming a bottleneck.
- **Click analytics** is offloaded to a time-series store (ClickHouse) for cheap retention + fast queries.
