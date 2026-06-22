# File System — "Database" Design

The default ask is **in-memory** — the "schema" describes object layout, not tables. For a persistent variant we cover the SQL design at the end.

## In-Memory Layout

```
Inode
├── id: int                     // monotonic
├── type: FILE | DIR | SYMLINK
├── ownerUid: int
├── groupGid: int
├── mode: int                    // 9 bits rwxrwxrwx
├── ctime/mtime/atime: Date
├── nlink: int                   // hard link count
└── kind-specific:
    FILE: content: Buffer (or chunked)
    DIR : entries: Map<string, Inode>
    SYMLINK: target: string

InodeTable: Map<inodeId, Inode>  // optional, for fast inode lookup
NameSpace : DirectoryInode root  // path → inode via traversal
```

A **dentry cache** speeds repeated path lookups: `Map<absPath, Inode>` invalidated on rename/unlink.

## Persistent Variant (SQL)

If asked to "persist the file system":

```sql
CREATE TYPE inode_type AS ENUM ('FILE','DIR','SYMLINK');

CREATE TABLE inodes (
    id BIGSERIAL PRIMARY KEY,
    type inode_type NOT NULL,
    owner_uid INT NOT NULL,
    group_gid INT NOT NULL,
    mode INT NOT NULL,
    ctime TIMESTAMPTZ DEFAULT now(),
    mtime TIMESTAMPTZ DEFAULT now(),
    atime TIMESTAMPTZ DEFAULT now(),
    nlink INT NOT NULL DEFAULT 1,
    size_bytes BIGINT NOT NULL DEFAULT 0,
    symlink_target TEXT     -- only for SYMLINK
);

CREATE TABLE file_chunks (
    inode_id BIGINT REFERENCES inodes(id) ON DELETE CASCADE,
    chunk_no INT NOT NULL,
    data BYTEA NOT NULL,
    PRIMARY KEY (inode_id, chunk_no)
);

CREATE TABLE dentries (
    parent_inode BIGINT REFERENCES inodes(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    inode_id BIGINT REFERENCES inodes(id),
    PRIMARY KEY (parent_inode, name)
);
CREATE INDEX dentries_inode ON dentries(inode_id);

CREATE TABLE fs_journal (
    id BIGSERIAL PRIMARY KEY,
    op TEXT NOT NULL,            -- mkdir, touch, write, unlink, etc.
    payload JSONB,
    user_uid INT,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Walking a Path (SQL)

```sql
-- Resolve /a/b/c with a CTE
WITH RECURSIVE path(level, name, parent_inode, inode_id) AS (
  SELECT 0, '', NULL::BIGINT, (SELECT id FROM inodes WHERE id = 1)  -- root
  UNION ALL
  SELECT path.level + 1, comp.name,
         path.inode_id,
         (SELECT inode_id FROM dentries WHERE parent_inode = path.inode_id AND name = comp.name)
    FROM path
    JOIN unnest(string_to_array(trim(leading '/' from $1), '/')) WITH ORDINALITY AS comp(name, ord) ON comp.ord = path.level + 1
)
SELECT * FROM path ORDER BY level;
```

Path traversal can be expensive — use a `dentries` index and cache absolute paths in Redis.

## NoSQL Variant (MongoDB)

```js
// inodes
{ _id: 1, type: 'DIR', ownerUid, groupGid, mode, nlink, size }
// dentries
{ _id: { parent: 1, name: 'home' }, inodeId: 2 }
// file_chunks
{ _id: { inodeId: 5, chunk: 0 }, data: BinData(...) }
```

Pros: per-inode flexibility (e.g., custom metadata).
Cons: no JOINs; tree walks become many round-trips.

## Indexes

- `dentries (parent_inode, name)` PK is the lookup path.
- `dentries (inode_id)` for reverse lookup (e.g., "what names does this inode have").

## Scaling

- Shard by `inode_id` for content (`file_chunks`).
- Top of the tree gets hot — cache aggressively (`/home`, `/var`, etc.).
- A networked variant becomes a distributed file system: HDFS / GFS / Ceph.

## Pros / Cons Summary

| | Pros | Cons |
|---|---|---|
| In-memory | Sub-µs ops, simple | No persistence |
| SQL | ACID, durable, recoverable | Path lookups expensive without cache |
| Mongo | Flexible schema | No JOINs, multi-round-trip walks |
