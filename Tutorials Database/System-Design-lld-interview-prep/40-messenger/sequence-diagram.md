# Messenger — Sequence Diagrams

## Bot Message

```mermaid
sequenceDiagram
    actor U
    participant Gw
    participant Bot as Bot Adapter
    U->>Gw: send to bot
    Gw->>Bot: webhook POST
    Bot-->>Gw: reply
    Gw->>U: deliver
```

## Reaction

```mermaid
sequenceDiagram
    actor U
    participant Gw
    U->>Gw: react(msgId, '👍')
    Gw->>DB: upsert reaction
    Gw->>Others: broadcast reaction update
```
