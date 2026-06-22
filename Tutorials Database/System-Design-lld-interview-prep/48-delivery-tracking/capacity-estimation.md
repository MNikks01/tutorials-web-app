# Tracking — Capacity

- 100M shipments/day; ~5 scans avg → 500M scan events/day = ~6K/sec.
- Storage: scan ~200B × 500M = 100GB/day → cold tier after 90 days.
- Tracking page reads: 100M/day; cache aggressively.
