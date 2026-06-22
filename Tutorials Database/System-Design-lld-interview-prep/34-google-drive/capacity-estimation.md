# Google Drive — Capacity

- See `33-dropbox/capacity-estimation.md` for storage volumes.
- Permission rows: 1B users × ~20 shared items = 20B perm rows; shard by item_id; aggressive cache.
- Permission cache hit-rate target > 95%.
