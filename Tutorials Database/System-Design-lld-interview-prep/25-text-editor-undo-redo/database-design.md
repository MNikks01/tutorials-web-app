# Undo/Redo — Database Design

In-memory by default. For undo-across-saves:

```sql
CREATE TABLE document_history (
  document_id TEXT, sequence BIGINT,
  op_type TEXT,            -- INS, DEL, GROUP_START, GROUP_END
  offset INT, length INT, text TEXT,
  group_id TEXT,
  ts TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (document_id, sequence)
);
```

Trim to last N entries per document.
