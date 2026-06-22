# Fantasy — Sequence

## Score Update

```mermaid
sequenceDiagram
    participant Feed
    participant API
    participant DB
    participant Redis
    Feed->>API: event{matchId, player:p1, kind:'RUN', value:1}
    API->>API: rule.scoreEvent → +1 pt
    API->>DB: SELECT entries WHERE players ?? p1
    DB-->>API: entryIds[]
    par per entry
      API->>Redis: ZINCRBY contest:{cid}:lb +1 entryId
    end
```

## Rank Read

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Redis
    U->>API: GET /contests/{id}/me
    API->>Redis: ZREVRANK contest:{id}:lb entryId
    API->>Redis: ZCARD contest:{id}:lb
    Redis-->>API: rank, total
    API-->>U: rank, percentile
```
