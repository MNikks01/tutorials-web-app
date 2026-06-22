# File System — Capacity Estimation

## Assumptions (In-Memory Variant)

- 1 M nodes (files + dirs).
- Average file size: 4 KB.
- Average directory has 20 entries.
- Tree depth ≤ 20.

## Memory Footprint

| Component | Per-node | Total |
|---|---|---|
| Inode metadata | ~150 B | 150 MB |
| Directory entries map (avg 20 entries × 50 B/entry) | ~1 KB | 100 K dirs × 1 KB = 100 MB |
| File content | 4 KB avg | 900 K files × 4 KB = ~3.6 GB |
| Locks (RWLock per inode) | ~100 B | 100 MB |
| Dentry cache | ~50 B per entry | 50 MB |

**Total RAM:** ~4 GB for 1 M nodes. Trivially fits on a single host.

## Operation Latency Targets

| Op | Target |
|---|---|
| stat | < 5 µs |
| read 4 KB | < 20 µs |
| write 4 KB | < 50 µs |
| ls (20 entries) | < 10 µs |
| find (1000 nodes) | < 5 ms |

These are achievable in pure-JS with V8; native (C/C++/Rust) is 10× faster.

## Persistent Variant Estimation

For a Dropbox-like service:

- 10 M users; 100 GB average storage / user → 1 EB total.
- Average user has 100 K files.
- 10 ops/sec/active user × 1 M concurrent = 10 M ops/sec.

This is **not** an in-memory problem anymore — distributed file system. Out of scope, but design implications:
- Object store (S3) for content
- Postgres / DynamoDB for metadata (inodes + dentries)
- CDN for hot reads
- Per-user shard

## Throughput Targets

| Variant | RPS |
|---|---|
| In-memory single-process | 1 M ops/sec |
| Persistent single-node SQL | 10 K ops/sec |
| Distributed | 1 M+ ops/sec aggregated |

## Concurrency Model

- Reader-writer locks per inode → high concurrency for read-mostly workloads.
- Hot directory (e.g., `/tmp` with many writers) becomes the bottleneck — solution: per-shard (per-prefix) locking or lock-free directory entries.

## Summary

- In-memory: ~4 GB for 1 M nodes; single host.
- Persistent: shard metadata; offload content to object store.
- Latency targets are tight (microseconds for in-mem). Avoid allocations in hot path.
