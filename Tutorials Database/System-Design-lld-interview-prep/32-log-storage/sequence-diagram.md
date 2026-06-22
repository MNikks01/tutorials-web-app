# Log Storage — Sequence Diagrams

## 1. Ingest

```mermaid
sequenceDiagram
    participant Agent
    participant Ingestor
    participant Kafka
    participant Indexer
    participant ES
    Agent->>Ingestor: batch events
    Ingestor->>Kafka: produce
    Indexer->>Kafka: consume
    Indexer->>ES: bulk index
```

## 2. Query

```mermaid
sequenceDiagram
    actor U
    participant QS as QueryService
    participant ES
    participant S3
    U->>QS: search(service=app, q='error', from=-30d)
    QS->>ES: query hot (last 7d)
    QS->>S3: query cold (older)
    QS->>QS: merge, sort by ts desc
    QS-->>U: page
```

## 3. Retention

```mermaid
sequenceDiagram
    participant Cron
    participant ES
    participant S3
    Cron->>ES: list segments > 7d old
    Cron->>ES: bulk export to S3 Parquet
    Cron->>ES: drop indices
```
