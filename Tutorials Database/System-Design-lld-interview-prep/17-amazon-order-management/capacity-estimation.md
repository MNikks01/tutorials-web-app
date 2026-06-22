# Order Management — Capacity Estimation

## Assumptions
- 30M MAU, 3M DAU, 5% conversion = 150K orders/day.
- Avg 2 shipments per order, 5 tracking events per shipment.

## Throughput
- Orders/day: 150K; peak (sale event) 10× → 17 rps.
- Shipments/day: 300K.
- Tracking events/day: 1.5M; peak 173/sec.

## Storage
- orders: ~600 B × 150K = 90 MB/day.
- order_lines: avg 3 × 100 B × 150K = 45 MB/day.
- shipments: ~400 B × 300K = 120 MB/day.
- tracking_events: ~200 B × 1.5M = 300 MB/day.

Annual: ~200 GB. Hot 18 months → ~300 GB. Cold-tier old.

## Cache
- Hot order view: 1M × 2 KB = 2 GB.

## Summary
- Storage > compute concern.
- Event-driven downstream is the key architecture decision.
