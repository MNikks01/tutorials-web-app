# Google Docs — Database Design

```sql
CREATE TABLE docs (
  id TEXT PRIMARY KEY,
  owner_id TEXT, title TEXT,
  current_version BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE doc_snapshots (
  doc_id TEXT REFERENCES docs(id),
  version BIGINT,
  content TEXT,
  taken_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (doc_id, version)
);

CREATE TABLE doc_ops (
  doc_id TEXT REFERENCES docs(id),
  version BIGINT,
  op_type TEXT, offset INT, length INT, text TEXT, attrs JSONB,
  author_id TEXT, client_op_id TEXT,
  ts TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (doc_id, version)
);
CREATE INDEX doc_ops_author ON doc_ops(author_id, ts);

CREATE TABLE doc_permissions (
  doc_id TEXT REFERENCES docs(id),
  user_id TEXT,
  role TEXT NOT NULL CHECK (role IN ('OWNER','EDITOR','COMMENTER','VIEWER')),
  PRIMARY KEY (doc_id, user_id)
);

CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  doc_id TEXT REFERENCES docs(id),
  anchor_start INT, anchor_end INT,
  thread_id TEXT,
  author_id TEXT, text TEXT,
  resolved BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

## Notes
- Snapshots taken every N ops (e.g., 100). Old ops can be trimmed beyond snapshot.
- For huge docs, content snapshot stored in object storage (S3) with a manifest in PG.
