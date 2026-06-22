# Parking Lot — Capacity Estimation

## Assumptions

- Single large lot: 10 floors × 500 spots = **5,000 spots**.
- Average occupancy time: 2 hours.
- Peak hour (e.g., 9 AM at an office complex): full turnover within 1 hour.
- Average vehicle stays 2 hours; average daily turnover per spot = 4 cars/day.

## Daily Throughput

```
Daily car-entries  = 5,000 spots × 4 turnovers/day = 20,000 entries/day
Daily car-exits    ≈ 20,000 exits/day
Display board reads = 5,000 viewers × 30 polls/h × 16 active hours = 2.4 M reads/day
```

## Peak Traffic

Worst case: morning rush, 80% of spots fill in 1 hour.
```
Peak entries      = 5,000 × 0.8 = 4,000 entries/hour
                  = 4,000 / 3,600 ≈ 1.1 entries/second
Peak exits (evening) ≈ 1.1 exits/second
```

Allocation latency budget: **100 ms p99**. At 1.1 rps that's trivially achievable — Postgres handles thousands of CAS updates per second on a single node.

## RPS / QPS / Writes / Reads

| Operation | Daily | Peak | Notes |
|---|---|---|---|
| `POST /tickets` (writes) | 20,000 | 1.1 rps | One INSERT + one UPDATE per entry |
| `POST /exit` (writes) | 20,000 | 1.1 rps | Transaction with 2 UPDATEs + 1 INSERT |
| `GET /availability` (reads) | 2.4 M | ~50 rps | Cached in Redis; barely touches DB |
| WebSocket fan-out | — | ~5,000 connections | One push per spot change |

**Net writes/sec at peak:** ~2.2/sec → well within a single Postgres node's capacity (~5,000 writes/sec).

**Net reads/sec at peak:** ~50/sec for availability, ~10/sec for ticket lookups. Redis covers 99% of reads.

## Storage Requirements

### Per-row estimates

| Table | Row size | Rows/day | Daily growth |
|---|---|---|---|
| `tickets` | ~250 B | 20,000 | 5 MB/day |
| `payments` | ~200 B | 20,000 | 4 MB/day |
| `spots` | ~150 B | 5,000 (constant) | 0 |
| `idempotency_keys` | ~1 KB | 40,000 | 40 MB/day (24h TTL → steady-state ~40 MB) |

**Annual growth (operational data):** ~3.3 GB/year. After 5 years: ~16 GB. Trivial.

If you operate **100 lots**, multiply by 100 → 330 GB/year. Still single-node territory. A 1 TB Postgres instance lasts a decade.

If you operate **10,000 lots** (regional aggregator), 33 TB/year. Shard by `lot_id`.

### Cold storage

After 90 days, move closed tickets to S3 / cold tier. Hot dataset stays under 1 GB even at 100 lots.

## Network Bandwidth

| Path | Payload | Peak Rate | Bandwidth |
|---|---|---|---|
| Entry/exit API | 1 KB | 2.2 rps | 17 Kbps |
| Availability poll | 0.5 KB | 50 rps | 200 Kbps |
| WebSocket push | 200 B | 5,000 conn × 1 push/min avg | 130 Kbps |

Total egress: well under 1 Mbps. Negligible.

## Cache Size

Redis stores:
- Per-lot availability counts: `{lotId}:{floorId}:{spotType} -> int` → 5,000 spot-grouping keys × 50 B ≈ 250 KB per lot.
- Active reservations: 5,000 × 200 B = 1 MB max.
- Idempotency cache (optional, also in Postgres): negligible.

Per lot: **< 2 MB** in Redis. For 100 lots: < 200 MB. A single t4g.small Redis instance suffices.

## Memory Requirements

In-process state per API node:
- Cached `ParkingLot` aggregate: ~5,000 spots × ~200 B = 1 MB.
- Connection pools, framework overhead: ~100 MB.

A 512 MB node is plenty. Two of them behind a load balancer for redundancy.

## Worked Example — Larger Scale

What if a city operator runs **500 lots of average 1,000 spots each**?

```
Total spots             = 500 × 1,000           = 500,000
Daily entries           = 500,000 × 4           = 2 M entries/day
Peak entries            = 2 M × (0.4 in 1 h)    = 800,000/hour = 222 rps
Peak DB writes          = 222 × 3 ops           = ~666 writes/sec
```

Now we're in "needs sharding" territory:
- Shard Postgres by `lot_id` → 4 shards of 125 lots each → 56 writes/sec/shard. Comfortable.
- Redis stays single-instance (sharded by lot if needed).
- WebSocket fan-out moves to a dedicated tier (e.g., AWS API Gateway WebSocket).
- Annual storage: ~330 GB/yr × 5 yr = 1.65 TB → still fits on a single beefy instance per shard.

## Throughput Headroom

Single Postgres node CAS ceiling: ~5,000 writes/sec. Our single-lot peak is 2.2/sec — **5 orders of magnitude headroom**. Even the 500-lot example is one order under the ceiling per shard.

The real bottleneck isn't the DB; it's the **gates** themselves (~10 cars/min physical throughput per gate). Engineering effort goes to UX (display board freshness, lost-ticket recovery) rather than scaling.

## Summary Table

| Metric | 1 lot | 100 lots | 500 lots |
|---|---|---|---|
| Spots | 5,000 | 500,000 | 500,000 |
| Daily entries | 20K | 2 M | 2 M |
| Peak writes/s | 2.2 | 220 | 220 |
| Storage/yr | 3.3 GB | 330 GB | 330 GB |
| DB topology | Single node | Single node + replica | Sharded (4 shards) |
| Redis | t4g.small | t4g.medium | t4g.large |
