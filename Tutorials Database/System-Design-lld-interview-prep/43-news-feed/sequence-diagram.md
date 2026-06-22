# News Feed — Sequence

## Post (push fan-out)

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Followers
    participant Cache
    U->>API: POST /posts
    API->>DB: persist
    API->>Followers: list (capped if mega-author)
    loop each follower
      API->>Cache: ZADD timeline:{fid} score=ts postId
    end
```

## Feed Load (hybrid)

```mermaid
sequenceDiagram
    actor U
    participant API
    participant Cache
    participant DB
    U->>API: GET /feed
    API->>Cache: ZREVRANGE timeline:{U} 0 50
    Cache-->>API: pushed postIds
    API->>DB: SELECT latest posts FROM celeb_authors followed by U
    DB-->>API: pulled posts
    API->>API: merge + rank
    API-->>U: feed
```
