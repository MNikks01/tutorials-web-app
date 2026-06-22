# Search Engine — Capacity

- 1B docs × 5KB = 5TB raw; index ~30% = 1.5TB.
- 100 shards × 15GB each.
- 10K QPS aggregate; scatter-gather across all shards per query.
- p99 < 200ms requires per-shard latency < 50ms.
