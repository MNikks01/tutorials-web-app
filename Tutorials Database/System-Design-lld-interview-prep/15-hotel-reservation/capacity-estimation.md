# Hotel Reservation — Capacity Estimation

## Assumptions
- 500K properties; 5M MAU; 500K DAU.
- 10:1 search:book ratio.

## Throughput
- Searches/day: 500K × 5 = 2.5M; peak 100 rps (CDN-cached).
- Bookings/day: 250K; peak 10 rps.
- Inventory writes per booking: avg 3 (3-night stay) → peak 30 writes/sec.

## Storage
- inventory_days: 500K properties × 3 room types × 365 days × 100 B = ~55 GB.
- reservations: 250K/day × 500 B × 365 = ~45 GB/year.
- After 5 years operational + cold tier: ~250 GB hot, ~1 TB total.

## Cache
- Per-(city, date range) availability: 200 KB × 10K hot keys = 2 GB Redis.
- Property metadata: 500 MB.

## Network
- Search results ~10 KB per page; CDN handles bulk.

## Summary
- Storage-light; throughput moderate.
- Per-property sharding scales to global chains.
