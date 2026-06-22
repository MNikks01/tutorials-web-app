# Car Rental — Capacity Estimation

## Assumptions
- 100K vehicles across 1K locations.
- 10K rentals/day; peak 5×.
- 30:1 search:book ratio.

## Throughput
- Searches/day: 300K; peak 17 rps (CDN-cached).
- Reservations/day: 10K; peak 0.6 rps.
- Inventory writes: ~4/reservation (4-day avg stay) → 2 writes/sec peak.

## Storage
- vehicles: 100K × 200 B = 20 MB.
- inventory: 1K locs × 5 categories × 365 days × 100 B = 180 MB.
- vehicle_availability (for SPECIFIC): 100K × 30 (days hot) × 50 B = 150 MB.
- reservations: 10K/day × 500 B = 5 MB/day → 1.8 GB/yr.

Modest. Single Postgres handles for years.

## Cache
- Per-(location, date range) snapshot: ~500 MB Redis.

## Summary
- Throughput is light; correctness on date range CAS is the work.
- One-way rentals add fleet repositioning headache, not data-volume issues.
