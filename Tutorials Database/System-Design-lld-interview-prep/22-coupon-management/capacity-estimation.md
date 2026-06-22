# Coupon Management — Capacity Estimation

## Assumptions
- 100K active coupons.
- 10M validations/day, 1M redemptions/day.
- Sale event: 5× peak.

## Throughput
- Validations: 10M/day = 115 rps avg, 580 rps peak.
- Redemptions: 1M/day = 12 rps avg, 60 rps peak.

## Storage
- coupons: 100K × 500 B = 50 MB.
- redemptions: 1M/day × 200 B = 200 MB/day → 73 GB/yr.
- coupon_user_usage: 1M × 50 B = 50 MB per coupon.

## Cache
- Hot codes pre-warmed in Redis.
- Validation cache (`code:userHash → result`) 1-min TTL.

## Summary
- Validation read-heavy; cache wins.
- Redemption write-heavy on hot codes; Redis CAS handles burst.
