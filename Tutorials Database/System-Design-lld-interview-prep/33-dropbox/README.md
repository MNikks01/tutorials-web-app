# Dropbox (File Sync)

> Companies: Dropbox, Box, Google. Tests block storage, dedup, sync algorithm, conflict resolution.

## 1. Problem Statement

Sync files across devices: chunk files into blocks; dedupe; track per-device versions; resolve conflicts; share folders.

## 2. Requirements

### Functional
- Upload/download files.
- Block-level dedup.
- Multi-device sync.
- Share folder w/ ACL.
- Version history.
- Conflict resolution (last-write-wins or rename-conflict).

### Non-Functional
- Resumable uploads.
- Storage efficient (dedup, compress).
- Bandwidth efficient (delta sync).

### Out of scope
- Real-time collab (#26).

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | |
| **Namespace** | Personal/team root |
| **File** | (path, currentVersion) |
| **FileVersion** | (file, hash, blocks[], size, modifiedBy) |
| **Block** | (hash, dedup count, storage url) |
| **Device** | Sync agent |
| **SyncCursor** | per-device watermark for delta |
| **ShareLink** | Public/limited |

## 5. Domain Model

Fixed-size blocks (e.g., 4MB) hashed (SHA256). File version = ordered list of block hashes. Upload checks which blocks server already has (set of hashes); only missing blocks uploaded.

Sync: client polls /delta?cursor=X; server returns changes since cursor.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (chunker), Observer (sync), Adapter (block storage), Decorator (encryption).

## 12. SOLID
Standard.

## 13. Concurrency
Per-file version locking; CAS on version increment.

## 14. Scalability
- Block storage in S3/B2.
- Metadata sharded by user.
- CDN for downloads of large blocks.

## 15. Reliability
- Block dedup + checksum verification.
- Resumable: PUT block ranges with range header.

## 16. Security
- E2E option: client encrypts blocks before upload.
- Share link with capability token.

## 17. Extensibility
- Variable-size blocks (CDC).
- Selective sync.
- Smart Sync (download on demand).

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Fixed 4MB blocks | Content-defined chunking | Simpler; CDC saves bandwidth on edits in middle |
| Server-side dedup | Client-side | Server sees more files; better dedup ratio |
| Last-write-wins | OT/CRDT | Files are blobs, not editable docs |

## 19. Interview Discussion

**Q: How is dedup measured?**
A: SHA256 of each block → set of references. Two users with same MP3 share one storage copy.

**Q: Conflict resolution?**
A: If two devices upload concurrent versions, server creates `filename (conflicted copy from device-2).ext` for the loser.

**Q: Resumable upload?**
A: Client uploads blocks individually with retries; server tracks which blocks are present per upload session.

**Q: Sync latency?**
A: WebSocket "notify" + delta poll on wake.

## 20. Roadmap
v1 — basic upload/download.
v2 — dedup + delta sync.
v3 — sharing + conflict.
v4 — selective sync + smart sync.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Same file uploaded twice → 0 new blocks second time.
- Delta sync returns only changed files.
- Conflict creates renamed copy.
- Resume upload after pause completes.
