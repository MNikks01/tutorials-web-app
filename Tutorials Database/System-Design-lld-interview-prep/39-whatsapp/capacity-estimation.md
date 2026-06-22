# WhatsApp — Capacity

- 2B MAU × 50 msgs/day = 100B msgs/day = ~1.16M msgs/sec avg, 5M peak.
- Each msg ~500B ciphertext × 5M = 2.5 GB/sec = 200 TB/day.
- Media: ~20 TB/day → S3/CDN.
- WS connections: ~500M concurrent peak.
- Gateway fleet sharded by user_id.
