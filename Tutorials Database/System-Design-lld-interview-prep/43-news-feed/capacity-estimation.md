# News Feed — Capacity

- 2B MAU; 500M DAU.
- Posts/day: 500M; peak 50K/sec.
- Avg follower count 200 → push fan-out 100B writes/day = 1.2M/sec.
- Top-1000 celebs handle pull; reduces fan-out.
- Redis timeline storage: 500M × 8B × 1000 = 4 TB; sharded.
