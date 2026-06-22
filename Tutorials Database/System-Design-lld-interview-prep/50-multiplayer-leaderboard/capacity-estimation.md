# Leaderboard — Capacity

- 100M players; 10M MAU.
- Matches: 10M/day = 116/sec avg; peak 1K/sec.
- Per match: ~4-100 players → 4× ZADD per match.
- LB reads: 100M/day = 1.2K/sec.
- Single Redis cluster sufficient; shard if global ZSET exceeds memory.
