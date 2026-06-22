# In-Memory File System (Unix-style)

> Companies: Google, Microsoft, Adobe, Oracle. Tests Composite pattern, tree traversal, and permissions.

## 1. Problem Statement

Implement a Unix-like hierarchical file system in memory: create/delete files and directories, list directory contents, navigate via paths, read/write file content, support permissions (owner/group/other), symlinks, hard links, and search via glob/regex patterns.

**Constraints:** thread-safe; up to 1 M nodes; sub-ms operations.
**Assumptions:** runs in a single process (no network, no persistence — that's a separate problem); paths use `/`.

## 2. Requirement Gathering

### Functional
- Create/delete files (with content) and directories.
- List directory entries (`ls`).
- Read/write/append file content.
- Navigate by absolute or relative path.
- Move and rename.
- Symlinks (named pointer to another path).
- Hard links (multiple names → same inode).
- Permissions check (read/write/execute, owner/group/other).
- Glob search (`*.txt`, `**/foo`).

### Non-Functional
- Thread-safe (multi-reader, single-writer per subtree).
- O(depth) for path lookup.
- < 100 µs simple operations.

### Extended
- Quota per user.
- Watch directory for changes (callbacks).
- Snapshots / copy-on-write.
- Case-insensitive option.

### Out of Scope
- Disk persistence (use `journaling` extension if asked).
- Network distribution.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Inode** | Backing entity: type, perms, owner, content/children |
| **File** | An inode with byte content |
| **Directory** | An inode whose content is a map of name → inode |
| **Symlink** | An inode that resolves to a path string |
| **Path** | Sequence of name components |
| **FileSystem** | Aggregate root + operations |
| **Permission** | Bitmask (rwx) for owner/group/other |
| **User** | uid + gid |
| **Resolver** | Resolves a path to an inode (handles `.`, `..`, symlinks) |

## 5. Domain Model

Each node is an **Inode** (Composite pattern). The base type defines `name`, `permissions`, `owner`, `group`. Subtypes specialize:
- `FileInode` → bytes (or chunked content).
- `DirectoryInode` → map of `name → Inode`.
- `SymlinkInode` → target path string.

**Hard links** share the same inode under different names → reference counting.

Paths are resolved recursively from the root; symlinks resolved up to a max depth (e.g., 40) to prevent loops.

Permissions are checked at each path component (need `x` on every traversed directory + `r/w` at the target).

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

(Not state-machine-driven; inodes are immutable in type once created. Optional state for files: NORMAL → LOCKED → NORMAL.)

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md). (For the in-memory variant, "schema" describes object layout; a persistent variant uses an actual DB.)

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Composite** | Directory contains Files & Directories uniformly | Recursive traversal is natural. |
| **Visitor** | Tree walks: search, du, chmod -R | Add operations without modifying nodes. |
| **Factory** | `InodeFactory.create(type, perms, owner)` | Centralize creation rules. |
| **Iterator** | Directory entries | Lazy listing. |
| **Decorator** | Read-only / append-only wrappers | Optional behaviors without subclassing. |
| **Strategy** | `IPermissionChecker` (Unix-style, ACL-style) | Pluggable models. |
| **Command** | Operations recorded for journaling/undo | Replayable. |

## 12. SOLID

- **SRP**: `PathResolver` only resolves; `PermissionChecker` only checks.
- **OCP**: new inode types (e.g., `DeviceInode`) extend the base.
- **LSP**: every `Inode.read()` honors "raises if !readable".
- **ISP**: `IDirectoryOps` vs `IFileOps` instead of one fat `INodeOps`.
- **DIP**: `FileSystem` depends on `IInode`, not on concrete types.

## 13. Concurrency Handling

The hazard: two threads `write` the same file, or one writes while another reads.

**Solution:**
- **Reader-writer lock** per inode: multiple readers, single writer.
- **Path-resolution snapshot**: hold a short lock during resolution; release before content I/O.
- For directory mutations (create/delete/rename): lock the parent directory; rename across directories locks both in canonical order.
- **Immutable directory entries map** + atomic swap on mutation → readers see consistent snapshot.

Distributed variant (network file system) uses leases.

## 14. Scalability

- In-memory: bound by RAM.
- Persistent: shard by top-level path / by tenant.
- Read-heavy: keep dentry cache hot.
- Write fan-out: append-only journal for crash recovery.

## 15. Reliability

- Journal each operation; on crash, replay from the last checkpoint.
- Reference-counted inodes prevent deletion of in-use files (Unix semantics).
- Symlink loop detection with depth limit.

## 16. Security

- POSIX permissions: owner/group/other × r/w/x.
- Optional ACLs (Decorator) for fine-grained.
- Owner-only privilege escalation: only owner or root can chmod.

## 17. Extensibility

- New node types → extend `Inode`.
- Quota enforcement → Decorator on `write`.
- Versioning → `InodeHistory` wrapper.
- Watchers / `inotify` → Observer pattern.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Composite over union types | Flat `Node` with kind enum | Composite enables Visitor naturally |
| Per-inode RWLock | Single global lock | Concurrency; cost = many locks |
| Reference-counted inodes | Garbage collect on path-delete | Unix semantics (open file survives unlink) |
| Path resolution: iterative | Recursive | Avoid stack overflow on deep trees |

## 19. Interview Discussion

**Q: How do you implement `cd`, `ls`, `cat`?**
A: Resolve path → check perms on each component → at target, dispatch by type.

**Q: How do hard links work?**
A: A directory entry maps a name to an inode reference. Multiple names → same inode. `unlink` decrements; reaches 0 → free inode.

**Q: How do you detect symlink loops?**
A: Track resolution depth; cap at 40 (Linux default). Beyond that → `ELOOP`.

**Q: Concurrency: two writers to the same file?**
A: Writer lock serializes; only one at a time, others wait.

**Q: How would you add quotas?**
A: Decorator on `write` that consults a `Quota` aggregate per user and rejects if exceeded.

**Q: How do you support snapshots?**
A: Copy-on-write directory tree: a snapshot increments refcounts; writes clone the affected node before modification.

**Q: How do you scale beyond one machine?**
A: Becomes a distributed file system problem (HDFS / GCS). Out of scope for the in-memory exercise.

## 20. Evolution Roadmap

**v1** — basic CRUD, single-threaded, perms.
**v2** — RWLocks, symlinks, hard links.
**v3** — journal + recovery, watchers.
**v4** — snapshots / COW, quotas, ACLs.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Create file in directory; list contains it.
- mkdir -p creates nested paths.
- `rm -r` deletes subtree.
- Move file between directories.
- Hard link: two names point to same content; unlink one keeps content.
- Symlink: follow correctly; loop detected.
- Permissions: read denied without `r`; write denied without `w`.
- Glob `*.txt` returns matching files in current directory.
- Concurrent readers + 1 writer: readers see consistent snapshot.

## 23. Key Learnings

- **Composite** is the canonical pattern for hierarchical data.
- Path resolution is its own subsystem — keep it isolated.
- Reference-counted inodes give Unix semantics for free.
- Loops kill — bound symlink depth and tree depth.
- Locking strategy matters: per-inode RWLock balances concurrency and complexity.
