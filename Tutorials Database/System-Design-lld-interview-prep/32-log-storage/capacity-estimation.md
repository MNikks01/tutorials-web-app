# Log Storage — Capacity

- 1M lines/sec × 1 KB = 1 GB/s ingress.
- Daily volume: 86 TB raw; ~20 TB compressed.
- 7-day hot tier ES: ~140 TB.
- 30-day cold S3: ~600 TB compressed.
- Kafka: 24h buffer = 24 × 86 TB = ~2 PB raw → cluster of brokers.
