# Google Docs — Capacity Estimation

## Assumptions
- 100M docs; 10M MAU; 1M concurrent editors at peak.
- Typing rate: 5 ops/s/active user.

## Throughput
- Total live ops: 1M × 5 / 1000 (only 0.1% actively typing at any second) = ~5K ops/sec.
- WS connections: 1M peak.

## Storage
- snapshots + ops: ~bytes per doc bounded by snapshot strategy.
- ~10 KB/doc avg + ~100 KB op log → 11 KB/doc avg = 1.1 TB total.

## Cache
- Per-doc in-memory state on owner server (~10 KB × hot docs).
- LRU evicts cold docs to S3 snapshot.

## Network
- WS pings + ops: ~100 B × 5K = 500 KB/s ingress + same out.

## Summary
- Per-doc affinity keeps single-writer correctness.
- WS fanout is dominant bandwidth.
- Snapshot + S3 tier for cold docs.
