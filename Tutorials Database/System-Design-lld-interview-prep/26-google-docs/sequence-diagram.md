# Google Docs — Sequence Diagrams

## 1. Concurrent Insert

```mermaid
sequenceDiagram
    actor A
    actor B
    participant Server

    A->>Server: INS('X', offset=5, baseVersion=10)
    B->>Server: INS('Y', offset=5, baseVersion=10)
    Server->>Server: linearize; accept A first at v11
    Server->>Server: transform B against A → INS('Y', offset=6)
    Server->>Server: accept B at v12
    Server-->>A: ack v11; broadcast B's transformed op
    Server-->>B: ack v12 with transformed offset
```

## 2. Offline Buffer + Reconnect

```mermaid
sequenceDiagram
    actor U
    participant Local
    participant Server
    U->>Local: edits while offline
    Local->>Local: queue ops
    Note over Server: server has accepted ops while U was offline
    Local->>Server: connect, send queued ops with baseVersion
    Server->>Server: for each op, transform against ops since baseVersion
    Server->>Local: ack with new offsets and current version
```

## 3. Presence

```mermaid
sequenceDiagram
    actor U
    participant Server
    actor Others
    U->>Server: WS open; send cursor 23
    Server-->>Others: broadcast {user, cursor:23}
    loop every 100ms
      U->>Server: cursor 24
      Server-->>Others: broadcast
    end
```
