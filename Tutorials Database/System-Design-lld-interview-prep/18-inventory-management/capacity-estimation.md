# Inventory Management — Capacity Estimation

## Assumptions
- 10M SKUs × 50 warehouses = 500M inventory rows (sparse — most are 0).
- Active SKU-warehouse pairs: ~50M.
- Movements/day: 5M (orders + receipts + transfers).

## Throughput
- Movements: 5M/day = 58 rps avg, 200 rps peak.
- Reads: 100M/day (every cart view triggers availability check) = 1.2K rps; mostly cached.

## Storage
- inventory: 50M × 200 B = 10 GB.
- stock_movements: 5M × 200 B = 1 GB/day → 365 GB/yr (hot 90 days = ~90 GB).
- lots: ~10M × 200 B = 2 GB.

## Cache
- Per-SKU availability: 10M × 50 B = 500 MB Redis.
- Catalog metadata: 10M × 100 B = 1 GB.

## Summary
- Storage > throughput concern.
- Per-warehouse sharding splits ledger writes.
- Hot inventory cache is the read path.
