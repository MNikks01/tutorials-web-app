# Parking Lot Multi-Threaded — Capacity Estimation

## Assumptions

- Same physical lot as base problem (5,000 spots).
- Spike scenario: stadium event, 1,000 entries in 60 seconds.

## Peak Load

```
Peak allocations/sec = 1,000 / 60 ≈ 17 rps   (avg)
Peak burst (10s)     = 200 rps
```

This is well within Postgres CAS throughput (~5K writes/sec). The challenge is **end-to-end latency under contention**, not raw throughput.

## Contention Analysis

When 100 concurrent requests target the same floor:
- Without `SKIP LOCKED`: each request blocks → serialization → p99 spikes.
- With `SKIP LOCKED`: requests pick disjoint candidates → p99 stays under 20 ms.

For striped locks (in-process):
- 64 stripes for 5,000 spots → ~78 spots/stripe.
- Hash distributes load evenly; contention probability per stripe ≈ N / 64 where N is concurrent allocators.
- Sweet spot: stripes ≈ 2× expected concurrent threads.

## Throughput vs Stripe Count

| Stripes | Throughput | Memory |
|---|---|---|
| 1 (global) | ~100 ops/sec | 1 lock |
| 16 | ~1,500 ops/sec | 16 locks |
| 64 | ~6,000 ops/sec | 64 locks |
| 1,024 | ~8,000 ops/sec | 1K locks |
| 5,000 (per-spot) | ~8,500 ops/sec | 5K locks |

Diminishing returns past 64; that's the recommended default.

## Memory

Striped locks: 64 × ~200 B = 12 KB. Negligible.
Per-spot locks: 5,000 × ~200 B = 1 MB. Still trivial.
Lock-free CAS: 0 extra memory.

## Backoff Budget

Bounded retries: max 5; backoff sequence: 1ms, 2ms, 4ms, 8ms, 16ms = 31 ms max. Beyond that → 503.

## Summary

- **Throughput is not the bottleneck.** Contention management is.
- **Stripe size = 64** for in-process; **`SKIP LOCKED`** for multi-instance.
- **Bounded retries + idempotency keys** make 503s a normal, recoverable outcome.
