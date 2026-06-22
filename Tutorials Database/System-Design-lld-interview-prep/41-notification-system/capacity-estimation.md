# Notification System — Capacity

- 10B notifs/day = 116K/sec avg, 1M/sec peak.
- Email: 80% volume.
- Per-channel Kafka topic with parallel consumers.
- Storage: notif metadata 200B × 10B/day = 2 TB/day; trim after 30 days hot.
