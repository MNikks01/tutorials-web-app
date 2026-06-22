# Airline Reservation — Capacity Estimation

## Assumptions

- Carrier with 200 daily flights × 180 seats avg = 36 K seats/day.
- 200K MAU, 30K DAU.
- 10:1 search:book ratio.

## Throughput

```
Searches/day        = 30K × 5 = 150K
Bookings/day        = 30K × 0.05 (5% conversion) = 1,500
Peak (8-10 PM IST)  = 5× avg → search ~25 rps, book ~0.4 rps
```

Very modest by SaaS standards.

## Storage

| Table | Size/row | Daily growth |
|---|---|---|
| flight_instances | ~300 B | 200 rows/day = 60 KB |
| pnrs | ~500 B | 1500 × 500 B = 750 KB |
| segments | ~200 B | 1500 × 1 × 200 B = 300 KB |
| passengers | ~300 B | 1500 × 1.5 × 300 B = 675 KB |
| inventory | constant updates | 0 |
| seats | constant | 0 |

Annual: ~1 GB/yr operational data. Negligible.

## Cache (Redis)

- Per-(O, D, date) availability snapshot: 60s TTL.
- Hot routes (top 100) pre-warmed.
- ~50 MB Redis is plenty.

## Network

- Search responses are ~10 KB JSON; CDN caches public catalog.
- Booking traffic is light.

## Summary

- The hard part is **search engine scaling** (ElasticSearch / specialized index), not the booking system.
- Booking is low-RPS, ACID-heavy → Postgres single node easily.
