# Dropbox — DB

```sql
CREATE TABLE namespaces (id TEXT PRIMARY KEY, user_id TEXT, root_path TEXT);
CREATE TABLE files (id TEXT PRIMARY KEY, namespace_id TEXT, path TEXT, current_version_id TEXT, deleted BOOLEAN DEFAULT FALSE);
CREATE INDEX files_ns_path ON files(namespace_id, path);

CREATE TABLE file_versions (
  id TEXT PRIMARY KEY, file_id TEXT REFERENCES files(id),
  hash TEXT, size_bytes BIGINT,
  block_hashes TEXT[],
  modified_by TEXT, modified_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE blocks (
  hash TEXT PRIMARY KEY,
  size_bytes INT,
  ref_count INT NOT NULL DEFAULT 0,
  url TEXT
);

CREATE TABLE sync_events (
  cursor BIGSERIAL PRIMARY KEY,
  namespace_id TEXT, type TEXT, path TEXT, version_id TEXT,
  ts TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX se_ns_cursor ON sync_events(namespace_id, cursor);

CREATE TABLE share_links (token TEXT PRIMARY KEY, file_id TEXT, mode TEXT, expires_at TIMESTAMPTZ);
```

Blocks: contents in S3. PG holds refcount for garbage collection.
