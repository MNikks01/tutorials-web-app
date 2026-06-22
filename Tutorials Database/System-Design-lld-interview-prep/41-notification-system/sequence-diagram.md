# Notification System — Sequence

```mermaid
sequenceDiagram
    actor Producer
    participant API
    participant Filter as Filter Chain
    participant Kafka
    participant Consumer
    participant Provider
    Producer->>API: enqueue
    API->>Filter: allow?
    alt allowed
      API->>Kafka: per-channel topic
      Consumer->>Kafka: consume
      Consumer->>Provider: send
      Provider-->>Consumer: messageId
      Consumer->>DB: attempt SENT
    else
      API->>DB: rejected (reason)
    end
    Provider->>API: webhook DELIVERED/FAILED
    alt failed retry
      API->>API: schedule retry with backoff
    end
```
