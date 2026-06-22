# Autocomplete — Sequence Diagrams

## 1. Suggest

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Trie
    U->>API: GET /suggest?prefix=ja
    API->>Trie: walk to "ja" node
    API->>API: read precomputed topK
    API->>API: rerank with user history (optional)
    API-->>U: 10 suggestions
```

## 2. Click → Bump

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Kafka
    U->>API: POST /select { query }
    API->>Kafka: produce (query, ts)
    Note over Kafka: async aggregator updates frequency and topK
```
