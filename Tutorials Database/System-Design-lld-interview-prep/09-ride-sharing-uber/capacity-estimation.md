# Ride Sharing — Capacity Estimation

## Assumptions

- 100 M users; 50 M MAU; 5 M DAU.
- 1 M drivers; 200 K concurrently online during peak hours.
- 5 rides/active rider/week → 200 K rides/day per region.
- 50 regions.
- GPS ping every 4 s per online driver.

## Daily Throughput

```
Rides/day            = 200 K × 50 regions      = 10 M rides/day
Ride requests/day    = 10 M × 1.2 (some unmatched) = 12 M
Location pings/day   = 200 K × 86400/4         = 4.3 B pings/day
Quote requests/day   = 5 M DAU × 5 quote previews = 25 M
```

## Peak Traffic (Friday night)

```
Peak rides/min       = 10 M × 3 / (24 × 60)    ≈ 20 K rides/min ≈ 333 rides/sec
Peak location pings  = 200 K / 4               = 50 K pings/sec
Peak quote requests  = 25 M × 3 / 86400        ≈ 870 rps
```

## RPS / QPS Summary

| Op | Peak rps | Notes |
|---|---|---|
| `POST /rides` | 333 | Match flow |
| `POST /driver/locations` | 50,000 | Edge → Kafka → Redis |
| `GET /quote` | 870 | Redis-served (surge) |
| `POST /driver/online` | 50 | |
| `GET /rides/{id}` | 5,000 | Hot during match + ride |
| Match attempts | 333 × 3 (avg 3 candidates) = 1000 | Redis GEOSEARCH |

## Writes / Reads

- Edge ingestion: 50K writes/sec (Redis GEO + Kafka).
- Database writes (sampled, every 10th ping persisted): ~5K/sec.
- Ride state writes: 333 rps + ~5 transitions/ride = 1.6K writes/sec.

## Storage

| Table | Size/row | Rows/day | Daily growth |
|---|---|---|---|
| `rides` | ~600 B | 10 M | 6 GB |
| `ride_events` | ~300 B | 50 M | 15 GB |
| `driver_location_history` (sampled 1/10) | ~80 B | 430 M | 35 GB |
| `payments` | ~250 B | 10 M | 2.5 GB |

**Annual growth (ride + events + location):** ~22 TB/year. After 5 years: ~110 TB hot.

Tier > 90 days location to cold; > 18 months rides to cold S3.

## Network Bandwidth

| Path | Peak |
|---|---|
| Location ingestion ingress | 200 B × 50K = 10 MB/s (modest with batching) |
| Redis GEO traffic | 1 KB × 200 K writes/s = 200 MB/s |
| Kafka throughput | 500 B × 50K = 25 MB/s/region |

Edge ingestion is the dominant bandwidth consumer.

## Cache Size

Redis (per region):
- Geo set (200 K online drivers × ~50 B) = 10 MB per type × 4 types = 40 MB.
- Surge per H3 cell: ~10 K cells × 50 B = 500 KB.
- Driver state cache: ~200 MB.

Total: ~250 MB/region × 50 regions = 12 GB. Comfortable.

## Memory

API tier: 2 GB per node × 200 nodes globally during peak (auto-scaled).
Matcher: dedicated tier; 4 GB × 50 (1 per region) = 200 GB.

## Worked Scale

| Tier | Concurrent drivers | Topology |
|---|---|---|
| Startup | 1 K | Single PG + Redis |
| City-scale | 10 K | PG primary + replica, Redis |
| Multi-city (this case) | 200 K | Per-region shards, Kafka, multi-AZ |
| Uber-scale | 5 M+ | Per-region with multi-master, multi-region, ML services |

## Summary

- **Location ingestion** is the dominant write load — Kafka-buffered, edge-processed, sampled into PG.
- **Matching is read-heavy** on the Redis geo set — sub-ms response.
- **Per-region sharding** isolates blast radius and matches operational reality.
- **Storage** grows fast (~22 TB/yr); cold-tier old data aggressively.
- **Hot paths**: Redis GEO + per-driver lock. Database is the system of record but not the hot path.
