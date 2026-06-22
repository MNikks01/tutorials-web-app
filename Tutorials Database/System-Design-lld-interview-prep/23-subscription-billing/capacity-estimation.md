# Subscription Billing — Capacity Estimation

## Assumptions
- 1M active subscriptions.
- Monthly mostly; annual ~10%.
- Each renewal = 1 invoice + 1 charge.

## Throughput
- Renewals/day: 1M / 30 = 33K avg, but **spike at midnight UTC start of month** to ~10K/min.
- Charges: same volume.
- Dunning retries: ~5% of renewals = 1.6K/day.

## Storage
- subscriptions: 1M × 500 B = 500 MB.
- invoices: 33K/day × 800 B = 26 MB/day → 9.5 GB/yr.
- invoice_lines: ~80 MB/day.

7-year retention: ~70 GB. Modest.

## Cache
- Plan definitions: tiny.
- Customer payment methods: in PSP tokens.

## Summary
- Bursty load at midnight; smooth via jittered scheduling.
- Long retention but small volume.
