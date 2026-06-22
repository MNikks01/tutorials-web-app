# Train — Capacity

- IRCTC: 800K tickets/day; tatkal openings 10x burst (~100K/min).
- Inventory rows tiny.
- Hot bottleneck: tatkal opening — Redis queueing.
