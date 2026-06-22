# Excel — Storage

.xlsx stored in object storage. PG metadata:

```sql
CREATE TABLE workbooks (
  id TEXT PRIMARY KEY, owner_id TEXT, name TEXT,
  blob_url TEXT, size_bytes BIGINT, updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE workbook_versions (
  workbook_id TEXT REFERENCES workbooks(id),
  version INT, blob_url TEXT, author_id TEXT, ts TIMESTAMPTZ,
  PRIMARY KEY (workbook_id, version)
);
```

Cell-level edit log (for collaborative):
```sql
CREATE TABLE cell_edits (
  workbook_id TEXT, sheet TEXT, addr TEXT,
  input TEXT, value TEXT, ts TIMESTAMPTZ,
  PRIMARY KEY (workbook_id, sheet, addr, ts)
);
```
