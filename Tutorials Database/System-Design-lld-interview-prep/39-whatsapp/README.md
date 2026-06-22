# WhatsApp (Messaging)

> Companies: WhatsApp, Signal, Telegram, Meta. Tests delivery semantics, E2E encryption, presence.

## 1. Problem Statement

Send 1:1 + group messages with delivery + read receipts; presence; offline queueing; E2E encryption (Signal protocol); media attachments; multi-device.

## 2. Requirements

### Functional
- Send/receive text + media.
- Delivery + read receipts.
- Online/last-seen presence.
- Groups (up to 1024 members).
- E2E encryption.
- Multi-device.
- History sync.

### Non-Functional
- p99 send < 200ms.
- Order preserved per sender.
- 99.99% uptime.

### Extended
- Voice/video calls.
- Status updates.
- Disappearing messages.

### Out of scope
- Voice/video signaling internals.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **User** | (id, phone, profile) |
| **Device** | per-user, holds E2E keys |
| **Conversation** | 1:1 or group |
| **Message** | encrypted payload + metadata |
| **Receipt** | sent/delivered/read |
| **MediaBlob** | S3 ref |
| **PresenceSession** | WS connection |

## 5. Domain Model

WS connections to gateway servers. Send: encrypt per recipient device, POST → gateway → fan-out to recipients' devices. Messages buffered for offline recipients.

Groups: server fans out per recipient device.

Receipts emit back via reverse flow.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Message:
```mermaid
stateDiagram-v2
    [*] --> SENT
    SENT --> DELIVERED
    DELIVERED --> READ
    SENT --> FAILED
```

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (transport: WS/push), Adapter (E2E cipher), Observer (presence broadcast), Saga (multi-device delivery).

## 12. SOLID
Standard.

## 13. Concurrency
Per-conversation ordering: sequence numbers; recipient gates by seq.

## 14. Scalability
- Gateway servers WS terminate; sharded by user_id.
- Message storage sharded by conversation_id.
- Media in S3 + CDN.

## 15. Reliability
- Message delivery: ack each hop; resend on missing ack.
- Outbox + push fallback for offline.

## 16. Security
- E2E (Signal Double Ratchet).
- Server stores ciphertext only.

## 17. Extensibility
- Reactions, replies, threads.
- Calls reuse signaling channel.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Server fan-out for groups | Sender-side | Reduces bandwidth on sender; metadata only |
| Per-device encryption | Per-user | Multi-device requires per-device keys |
| Push fallback | WS only | Battery / mobile |

## 19. Interview Discussion

**Q: How does E2E work for groups?**
A: Sender Key protocol: shared key per group, distributed pairwise; messages encrypted once.

**Q: Message ordering across devices?**
A: Per-conversation seq number assigned by server; clients buffer until seq+1.

**Q: Multi-device sync?**
A: New device pulls history via secure session; existing devices encrypt for new device key.

## 20. Roadmap
v1 — 1:1 plaintext.
v2 — E2E + groups.
v3 — multi-device.
v4 — calls + status.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Send delivered when recipient online.
- Offline message stored and delivered on reconnect.
- Group fan-out delivers to all members.
- Order preserved per sender.
