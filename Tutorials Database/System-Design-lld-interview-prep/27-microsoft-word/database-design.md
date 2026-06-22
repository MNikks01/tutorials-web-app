# Microsoft Word — Storage / DB

Documents stored as .docx blobs in object storage.

```sql
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  title TEXT,
  blob_url TEXT,            -- s3://...
  size_bytes BIGINT,
  current_version INT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE document_versions (
  doc_id TEXT REFERENCES documents(id),
  version INT,
  blob_url TEXT,
  author_id TEXT, ts TIMESTAMPTZ,
  PRIMARY KEY (doc_id, version)
);
```

Index by `documents(owner_id, updated_at DESC)` for "My docs".
