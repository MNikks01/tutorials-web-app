# Stock Trading — Capacity Estimation

## Assumptions
- 5M users, 500K DAU (trading days only).
- 10 orders/active/day = 5M orders/day.
- 70% fill rate → 3.5M fills/day.

## Throughput
- Peak (market open 9:15 AM IST): 30% of orders in first 15min.
- Peak rps: 5M × 0.3 / 900 = 1,667 rps.
- Fill ingest peak: ~1,200 rps.

## Storage
- orders: 5M × 500 B = 2.5 GB/day → 900 GB/yr.
- fills: 3.5M × 200 B = 700 MB/day.
- trades + ledger: similar.

Annual: ~2 TB; 7-year retention → 14 TB. Sharding mandatory.

## Cache
- Active orders per account: hot in Redis.
- Symbol metadata: small in-memory.

## Network
- Order ack p99 < 50ms → market data + venue connectivity matters more than DB.

## Summary
- High write rate at open/close; off-peak quiet.
- Sharding by account_id required.
- Ledger correctness over throughput.
