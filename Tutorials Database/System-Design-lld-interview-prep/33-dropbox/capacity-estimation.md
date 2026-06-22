# Dropbox — Capacity

- 500M users; 100M MAU.
- Avg 50GB/user × 100M = 5 EB raw; dedup factor ~1.5× → ~3.3 EB stored.
- Uploads: 50K block puts/sec.
- Metadata: ~2KB/file × 50 files/user × 500M = 50 TB metadata.
- Shard metadata by namespace_id.
