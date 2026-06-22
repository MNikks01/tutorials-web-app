# Google Drive

> Combines Dropbox-style storage with collab editing (#26) and rich sharing.

Refers heavily to `33-dropbox` for storage and `26-google-docs` for collaboration. This folder focuses on the **federated sharing + permissions** aspect.

## 1. Problem Statement

Cloud storage with rich ACL: owner/editor/commenter/viewer, link sharing, domain sharing, sub-folder permissions, transferable ownership, suspended access.

## 2. Requirements

### Functional
- Files + folders.
- Permissions: per-file, inherited per-folder.
- Share via email or link.
- Trash + restore.
- Search across files.
- Quota per user.

### Non-Functional
- Permission check p99 < 30ms.
- Search p99 < 500ms.

### Out of scope
- Real-time editing (#26).
- Block storage details (#33).

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **DriveItem** | File or folder |
| **Permission** | (item, principal, role) — principal = user/group/domain/link |
| **ShareLink** | Capability with token |
| **Trash** | Soft-delete bin |
| **Quota** | Per user |
| **SearchIndex** | Filename + content (ElasticSearch) |

## 5. Domain Model

ACL: each DriveItem has direct permissions + inherited from parent chain. Effective permission = union.

Trash: items marked deleted with `deletedAt`; auto-purged after N days.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Item: ACTIVE → TRASHED → PURGED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Composite (tree), Decorator (permission inheritance), Strategy (share link types).

## 12. SOLID
Standard.

## 13. Concurrency
- Folder moves require locking parent chain to detect cycles.
- Permission check read-heavy, cached.

## 14. Scalability
- Metadata shard by user_id (owner).
- Permission cache per (item, user).
- Search via ES.

## 15. Reliability
- Idempotent rename.
- Outbox events for permission changes.

## 16. Security
- ACL enforced server-side.
- Audit log per access.

## 17. Extensibility
- Domain-level sharing.
- Transfer ownership.

## 18. Tradeoffs
- Inheritance vs explicit permissions on every item — inheritance reduces storage.

## 19. Interview Discussion

**Q: How do you compute effective permissions?**
A: Walk parent chain; collect permissions; union with item's own; cache result per (item, user).

**Q: Move item with different parent ACL?**
A: Effective ACL changes immediately; cache invalidated.

**Q: Link sharing security?**
A: Token includes role + expiry, signed. Server validates.

## 20. Roadmap
v1 — single-user. v2 — sharing with email. v3 — link sharing + domain. v4 — workspace-level admin controls.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Permission inheritance correct after move.
- Trash + restore preserves path.
- Quota enforced on upload.
