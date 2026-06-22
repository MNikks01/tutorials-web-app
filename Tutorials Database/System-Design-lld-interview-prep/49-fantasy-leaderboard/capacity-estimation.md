# Fantasy — Capacity

- IPL final: 10M concurrent users on one contest.
- Match events: ~6 events/over × 240 overs/day = ~1.5K events/day.
- Each event fans out to all entries with that player → up to 10M ZINCRBY each → 100K ops/sec peak.
- Per-contest sharding into 10 buckets handles it.
