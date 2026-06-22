# Search Engine — Storage

Index segments on disk per shard (Lucene-style):
- Term dictionary + postings + positions.
- Doc store (forward index for snippets).
- Optional `_id → docId` map.

Metadata in PG for catalog of shards/segments. Compaction merges small segments.
