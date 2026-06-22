# Dropbox — Sequence Diagrams

## 1. Upload with Dedup

```mermaid
sequenceDiagram
    actor C as Client
    participant API
    participant DB
    participant S3
    C->>C: chunk file → hashes[]
    C->>API: POST /upload/check { hashes }
    API->>DB: which hashes exist?
    API-->>C: missing[]
    loop per missing block
      C->>API: PUT /blocks/{hash} (binary)
      API->>S3: put object
      API->>DB: INSERT block
    end
    C->>API: POST /files { path, hashes[] }
    API->>DB: INSERT FileVersion + update File.currentVersion
```

## 2. Delta Sync

```mermaid
sequenceDiagram
    actor C
    participant API
    participant DB
    C->>API: GET /delta?cursor=X
    API->>DB: SELECT events WHERE cursor > X LIMIT 1000
    DB-->>API: events
    API-->>C: events + newCursor
    C->>C: apply changes locally
```

## 3. Conflict

```mermaid
sequenceDiagram
    participant D1
    participant D2
    participant API
    D1->>API: PUT file v=2 (baseVersion 1)
    API->>DB: ok
    D2->>API: PUT file v=2 (baseVersion 1)
    API->>DB: baseVersion stale → conflict
    API-->>D2: 409 CONFLICT (server has v=2)
    D2->>D2: rename local → "file (conflicted copy).ext"
    D2->>API: PUT renamed
```
