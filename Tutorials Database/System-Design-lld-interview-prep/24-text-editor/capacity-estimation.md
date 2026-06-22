# Text Editor — Capacity Estimation

## Assumptions
- Single document up to 10 MB.
- Edit rate during active typing: 10 ops/sec.

## Memory
- Piece table: ~original size + add buffer size + ~16 B × piece count.
- After 1M small edits: piece count ~1M → 16 MB overhead.
- Periodic compaction merges adjacent pieces.

## Throughput
- Insert/delete: O(log n) with red-black tree of pieces.
- Find: O(n) sequential.

## Summary
- Memory-bounded by content size + pieces overhead.
- Compaction reduces piece count.
