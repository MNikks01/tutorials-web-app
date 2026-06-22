# Google Drive — DB

```sql
CREATE TABLE drive_items (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES drive_items(id),
  owner_id TEXT,
  name TEXT,
  kind TEXT CHECK (kind IN ('FILE','FOLDER')),
  size_bytes BIGINT,
  trashed_at TIMESTAMPTZ,
  blob_url TEXT,    -- for files
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX di_parent ON drive_items(parent_id);
CREATE INDEX di_owner ON drive_items(owner_id);
CREATE INDEX di_trash ON drive_items(trashed_at) WHERE trashed_at IS NOT NULL;

CREATE TABLE permissions (
  item_id TEXT REFERENCES drive_items(id),
  principal_id TEXT,
  role TEXT CHECK (role IN ('OWNER','EDITOR','COMMENTER','VIEWER')),
  inherit BOOLEAN DEFAULT TRUE,
  PRIMARY KEY (item_id, principal_id)
);
CREATE INDEX perms_principal ON permissions(principal_id);

CREATE TABLE share_links (
  token TEXT PRIMARY KEY, item_id TEXT, role TEXT,
  expires_at TIMESTAMPTZ, domain_restriction TEXT
);

CREATE TABLE quotas (user_id TEXT PRIMARY KEY, used_bytes BIGINT DEFAULT 0, limit_bytes BIGINT);
```
