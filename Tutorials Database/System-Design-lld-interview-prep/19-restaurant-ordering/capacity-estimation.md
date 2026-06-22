# Restaurant Ordering — Capacity Estimation

## Assumptions
- 50K restaurants on platform.
- Average restaurant: 100 orders/day.
- Peak hour (dinner): 30% of orders/h.

## Throughput
- Orders/day: 5M; peak 50 orders/sec across all tenants.
- Per-restaurant peak: 30 orders/h = 0.5/min.
- KDS WS messages: ~5 per order × 5M = 25M/day.

## Storage
- orders: 5M × 200 B = 1 GB/day → 365 GB/yr.
- order_items: 5M × 4 × 150 B = 3 GB/day.
- bills/payments: ~1 GB/day.

Annual ~2 TB; hot 90 days; cold-tier after.

## Cache
- Per-restaurant menu: 50K × 10 KB = 500 MB.
- Active tables state: small per-restaurant.

## Network
- Per-restaurant POS ~1 Kbps; aggregate 50 Mbps.

## Summary
- Multi-tenant scale; per-restaurant throughput tiny.
- KDS WS is the realtime push channel.
