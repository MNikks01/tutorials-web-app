# Google Drive — Sequence Diagrams

## 1. Permission Check

```mermaid
sequenceDiagram
    participant API
    participant Cache
    participant DB
    API->>Cache: GET perm:{item}:{user}
    alt hit
      Cache-->>API: role
    else miss
      API->>DB: walk parent chain; collect permissions
      API->>API: union → effective role
      API->>Cache: SET perm:{item}:{user}
    end
```

## 2. Move Item (Invalidate Cache)

```mermaid
sequenceDiagram
    actor U
    participant API
    participant DB
    participant Cache
    U->>API: PATCH item.parentId = newParent
    API->>DB: cycle check; update parent
    API->>Cache: invalidate descendants' perm cache
```
