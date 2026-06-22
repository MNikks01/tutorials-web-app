# Multi-Elevator Management — Capacity Estimation

## Assumptions

- 60-floor tower, 12 elevators in 2 banks (low-rise 1–30, high-rise 25–60).
- 8,000 occupants; ~6 trips/person/day = 48,000 trips/day.
- Up-peak (8:30–9:30 AM): 40% of trips compressed.

## Throughput

```
Trips/day            = 48,000
Hall+destination calls/day = ~48,000
Peak call rate       = 48,000 × 0.4 / 3600 = 5.3 calls/sec
```

5–6 calls/sec is trivial for the optimizer (sub-ms cost computation per candidate × ≤ 12 elevators).

## Decision Latency Budget

| Step | Budget |
|---|---|
| Receive call | 5 ms |
| Filter chain | 5 ms |
| Cost computation × 12 | 20 ms |
| Persist decision (async) | 0 (off hot path) |
| Notify elevator | 10 ms |
| **Total target** | **< 50 ms p99** |

Comfortably under the 200 ms NFR.

## Memory

- Per-elevator state: ~1 KB.
- Per-bank state: ~12 KB.
- History buffer for peak detection: 60 s × 6 calls/s × 100 B = 36 KB.

Total per optimizer process: ~1 MB. JVM/Node process baseline dwarfs it.

## Storage

- `dispatch_decisions`: 48 K/day × 200 B = ~10 MB/day per building × 365 = 3.6 GB/year.
- `bank_mode_history`: a few rows per day.

Easily handled by a single Postgres instance for any portfolio < 10K buildings.

## Network

- Elevator heartbeats: 12 × 1 Hz × 200 B = 2.4 KB/s/bank. Negligible.
- API ingress (calls): 5 rps × 500 B = 2.5 KB/s.

## Summary

- Workload is **decision-latency-bound**, not throughput-bound.
- Per-building optimizer fits in < 100 MB RAM, sub-50 ms decisions.
- Telemetry (decisions log) ~3.6 GB/year/building — cheap.
- Multi-thousand-building portfolios → run optimizers in pods; one per bank.
