# Google Docs (Collaborative Editor)

> Companies: Google, Microsoft, Atlassian, Notion. Tests CRDT/OT, real-time sync, presence.

## 1. Problem Statement

Multi-user, real-time text editor with permissions, comments, suggestions, version history. Concurrent edits must converge to same final document on all clients.

## 2. Requirement Gathering

### Functional
- Multiple users edit same doc concurrently.
- See others' cursors and selections (presence).
- Conflict-free merging.
- Version history; restore.
- Comments tied to ranges.
- Suggestions (track changes).
- Sharing (view/comment/edit roles).

### Non-Functional
- 50ms ping-to-update at p99.
- Eventual consistency: all clients converge.
- 99.99% uptime.

### Extended
- Offline editing.
- Mobile clients.
- Templates.

### Out of scope
- Formatting rendering details.
- Files API (Drive lives in #34).

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Document** | The shared content |
| **Operation** | Atomic edit (insert/delete/format) with metadata |
| **Site** (CRDT) or **Author + Version** (OT) | Identity for ops |
| **PresenceSession** | Live cursor + name + color |
| **Comment** | Range-anchored thread |
| **Suggestion** | Proposed change |
| **Permission** | Role: OWNER/EDITOR/COMMENTER/VIEWER |
| **Snapshot** | Periodic full-state |

## 5. Domain Model

Two approaches:
- **OT (Operational Transformation):** Google Docs' approach. Server linearizes ops; clients transform local ops against server's accepted log.
- **CRDT:** decentralized; ops carry causal metadata; merge order-independent. Easier multi-server.

We model **OT with central authority** (Docs-style).

Client buffers local ops; server accepts in order; on conflict, transforms.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
Doc has no rich state; permissions yes.

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns

| Pattern | Where |
|---|---|
| **Command** | Each Op |
| **Strategy** | TransformAlgorithm (OT vs CRDT) |
| **Observer** | Presence subscribers |
| **Mediator** | Server linearizing ops |
| **Memento** | Snapshots |

## 12. SOLID
Standard.

## 13. Concurrency
- Per-document single-writer (the server's accept loop).
- Clients batch ops; send + ack.
- OT transformations correctness is the central technical challenge.

## 14. Scalability
- Per-document affinity to one server (consistent hashing).
- WebSocket fanout from doc owner.
- Snapshots periodic; replay from snapshot + ops for recovery.

## 15. Reliability
- Ops carry client UUIDs; idempotent.
- Snapshot every N ops.
- Heartbeats for presence.

## 16. Security
- ACL per doc.
- ShareLink with HMAC + expiry.
- DLP scanning for sensitive content.

## 17. Extensibility
- Rich formatting → ops carry attributes.
- Comments + suggestions → side data.
- Audit trail.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| OT with central server | CRDT distributed | Google's history; simpler invariants |
| Per-doc affinity | Round-robin | Required for linearization |
| WS for live | Polling | Latency |

## 19. Interview Discussion

**Q: Two users insert at same position simultaneously?**
A: Server orders; second user's op is transformed (offset adjusted) to land at the same relative position.

**Q: Offline edits?**
A: Client queues ops; on reconnect, send batched; server transforms against accepted ops since divergence.

**Q: How does presence work?**
A: WebSocket session per user; broadcast cursor positions every 100ms.

**Q: How big is the op log?**
A: Snapshots every 1000 ops; old log trimmed.

## 20. Evolution Roadmap

v1 — text only, OT, central server. v2 — formatting, comments. v3 — suggestions, version history. v4 — offline + CRDT for multi-region.

## 21. Production Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Two concurrent inserts at same position converge.
- Insert then delete same range converge.
- Offline edit queue applies on reconnect.
- Snapshot + replay reconstructs doc.
