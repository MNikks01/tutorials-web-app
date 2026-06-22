# Food Delivery — Capacity Estimation

## Assumptions
- 50M MAU; 5M DAU; 0.5 orders/active/day = 2.5M orders/day.
- 100K active delivery partners during peak.
- 1M restaurants.

## Throughput
- Orders/day: 2.5M; peak (dinner) 5× → 145 rps.
- Partner location pings (every 4 s, only when on-job + idle): 100K × 0.25 Hz = 25K pings/sec.
- Tracking WS pushes: 100K active orders × 0.25 Hz = 25K msgs/sec.

## Storage
- orders/day: 2.5M × 800 B = 2 GB/day → 730 GB/yr.
- delivery_jobs/day: 2.5M × 300 B = 750 MB/day.
- Tracking history (sampled): ~50 GB/day; aggressive tiering.

## Cache
- Per-region Redis GEO: 100K × 50 B = 5 MB per region.
- Restaurant search index: in ElasticSearch.

## Summary
- Throughput similar to ride-sharing; same architectural pattern (per-region shards + Kafka + Redis GEO).
- Cold-tier order history > 18 months.
