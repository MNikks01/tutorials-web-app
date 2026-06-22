# WhatsApp — Sequence Diagrams

## 1. Send 1:1

```mermaid
sequenceDiagram
    actor A
    participant Gw
    actor B
    participant Push
    A->>Gw: send envelope{ciphertext per B's devices}
    Gw->>Gw: assign seq; persist
    alt B online
      Gw->>B: push via WS
    else
      Gw->>Push: APNs/FCM
      Gw->>Gw: buffer message for B
    end
    B->>Gw: receipt DELIVERED
    Gw->>A: receipt
```

## 2. Group Fan-Out

```mermaid
sequenceDiagram
    actor A
    participant Gw
    actor M1
    actor M2
    A->>Gw: send envelope{ciphertext per device}
    par
      Gw->>M1: deliver
    and
      Gw->>M2: deliver
    end
    M1->>Gw: DELIVERED
    M2->>Gw: DELIVERED
```

## 3. Offline → Reconnect

```mermaid
sequenceDiagram
    actor B
    participant Gw
    B->>Gw: WS open, lastSeq=42
    Gw->>Gw: fetch messages with seq > 42
    Gw->>B: stream buffered
```
