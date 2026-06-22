# Text Editor — Database Design

In-memory; persistent variant:

```sql
CREATE TABLE documents (
  id TEXT PRIMARY KEY,
  owner_id TEXT,
  content TEXT,                  -- snapshot
  version BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE document_edits (
  id BIGSERIAL PRIMARY KEY,
  document_id TEXT REFERENCES documents(id),
  version BIGINT,
  op_type TEXT,        -- INS, DEL
  offset INT, length INT, text TEXT,
  author_id TEXT,
  ts TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX edits_doc_version ON document_edits(document_id, version);
```

Snapshot every N edits to bound replay.

## Notes
- Edit log is append-only; great basis for undo.
- For collaboration, edits carry CRDT/OT metadata (covered in #26).
