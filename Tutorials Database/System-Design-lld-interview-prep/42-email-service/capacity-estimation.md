# Email Service — Capacity

- 1M emails/min = 1.4B/day.
- Storage: ~5KB × 1.4B = 7TB/day; aggressive cold tier.
- Track events: ~3× volume.
- SMTP fleet: 100s of workers, per-IP rate limits.
