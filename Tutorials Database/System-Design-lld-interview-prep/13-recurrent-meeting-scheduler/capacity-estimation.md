# Recurrent Meeting Scheduler — Capacity Estimation

## Assumptions

- 1M users, 200K DAU.
- Each user has ~30 active series.
- Calendar view queries 30-day window 20x/day per active user.

## Throughput

- Series creates: 200K × 0.05 = 10K/day = ~0.5 rps avg, 5 rps peak.
- Series expansions (cache misses): 200K × 20 × 0.05 (miss rate) = 200K/day = ~5 rps avg, 20 rps peak.
- EXDATE/override: ~30K/day = ~0.5 rps avg.

## Storage

- `series`: 1M users × 30 series × 200 B = 6 GB.
- `series_exdates`: ~1M × 200 B = 200 MB.
- `series_overrides`: ~500K × 300 B = 150 MB.
- `series_occurrences_cache`: avg 30 occurrences × 200 B × 30M series = 180 GB.

Cache is the bulk; tier or rebuild on demand for cold series.

## Cache (Redis)

- Per-user 30-day occurrence cache: 200K DAU × 10 KB = 2 GB.
- Series expansion cache (parsed RRULE): 30M × 1 KB = 30 GB → don't cache; recompute is cheap.

## Compute

- Expansion: 30-day window over WEEKLY rule with BYDAY ≈ ~22 candidates × 5 microseconds = 110 µs.
- p99 < 1 ms for typical series.
- Heavy MONTHLY/BYSETPOS rules: ~500 µs. Still well under 20 ms NFR.

## Summary

- Tiny throughput, modest storage, compute-cheap.
- Bottleneck is **cache management** for materialized occurrences.
- Bounding via 5-year horizon prevents runaway memory.
