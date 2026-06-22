# Elevator System — Capacity Estimation

## Assumptions

- A 50-floor commercial tower with 8 elevators.
- 5,000 daily occupants. Average 6 elevator trips/person/day = 30,000 trips/day.
- Peak hour (9 AM): 40% of all trips compressed into 1 hour = 12,000 trips/hour ≈ 3.3 trips/sec.

## Daily Throughput

- Trips/day: 30,000
- Hall calls/day: 30,000 (one per trip)
- State transitions/day: ~10 per trip × 30,000 = 300,000 (move, stop, open, close, etc.)

## Peak Traffic

- 3.3 hall calls/sec, average across 8 elevators → 0.4 calls/sec/elevator.
- Dispatcher tick: every 100 ms → 10 ticks/sec × 8 elevators = 80 evaluations/sec.

## RPS / QPS

| Operation | Peak rate | Notes |
|---|---|---|
| API hall-call writes | 3.3 rps | Trivial |
| WebSocket state-change events | 30 events/sec | One per state transition |
| DB writes (event log) | 30 writes/sec | Batched in 100 ms windows → 10 batched writes/sec |
| DB writes (snapshot) | 30 writes/sec (UPSERTs) | Or batched at 1 Hz |
| Dashboard reads | 5 rps | Cached |

## Storage

| Table | Row size | Rows/day | Daily growth |
|---|---|---|---|
| `elevator_events` | ~400 B | 300,000 | 120 MB/day |
| `hall_requests` | ~150 B | 30,000 | 4.5 MB/day |
| `elevator_state_snapshot` | (UPSERTs only) | constant | 0 |

Annual event-log growth per building: **~44 GB/year**.

Retention: keep raw 30 days, downsample to 1-min aggregates for 1 year, drop raw after. With aggregation, long-term storage drops to ~5 GB/year.

For a fleet of 100 buildings: 4.4 TB/yr raw. Cassandra or S3 tier becomes the right destination.

## Network Bandwidth

- API ingress: 1 KB × 3.3 rps ≈ 3 KB/s. Negligible.
- WebSocket fanout: 30 events/s × 500 B × 50 dashboards ≈ 750 KB/s peak. Modest.

## Cache Size

- Per-building hot state: 8 elevators × ~1 KB + 50 floors × 50 B = ~10 KB. Trivial.
- Per-100-buildings: 1 MB. A single `t4g.micro` Redis suffices for state cache.

## Memory Requirements

In-memory controller per building: ~10 KB working set. Even 100 buildings on one process: 1 MB + framework overhead.

In practice you'd run 1 controller per building (or per cluster of small buildings) for blast-radius isolation, with HA standby. Vertical sizing: 1 vCPU + 512 MB.

## Worked Examples

| Deployment | Buildings | Peak RPS | DB topology |
|---|---|---|---|
| Single tower | 1 | 3.3 | Single PG node |
| Mid-size REIT | 100 | 330 | PG primary + replica |
| Mega operator | 10,000 | 33,000 | PG sharded by building + Cassandra for events |

The 10K-building case hits ~330 K events/sec — clearly past Postgres single-node ingest (~10 K writes/sec). Sharding splits it 100 ways → 3.3 K writes/sec/shard.

## Summary

The system is not RPS-bound; it's:
- **Latency-bound** in dispatch (every 100 ms tick must complete).
- **Storage-bound** in telemetry at fleet scale.
- **HA-bound** in availability (no outage tolerance in a tall building).
