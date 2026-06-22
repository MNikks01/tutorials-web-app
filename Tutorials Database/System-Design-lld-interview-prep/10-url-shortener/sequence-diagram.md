# URL Shortener — Sequence Diagrams

## 1. Create Short URL

```mermaid
sequenceDiagram
    actor User
    participant API as UrlService
    participant BL as Blacklist
    participant Gen as AliasGenerator
    participant Range as RangeAllocator
    participant DB

    User->>API: POST /urls {longUrl, customAlias?, ttl?}
    API->>BL: allowed(longUrl)
    alt blocked
        BL-->>API: false
        API-->>User: 403 URL_BLOCKED
    else allowed
        alt customAlias provided
            API->>DB: INSERT alias ON CONFLICT DO NOTHING
            alt inserted
                DB-->>API: ok
            else taken
                API-->>User: 409 ALIAS_TAKEN
            end
        else auto
            API->>Gen: next()
            opt range exhausted
                Gen->>Range: reserve(100000)
                Range->>DB: SELECT nextval('alias_counter')
            end
            Gen-->>API: alias
            API->>DB: INSERT alias
        end
        API-->>User: 201 { shortUrl }
    end
```

## 2. Redirect (Hot Path)

```mermaid
sequenceDiagram
    actor Visitor
    participant CDN
    participant Edge as RedirectService
    participant Cache as Redis
    participant DB as Postgres
    participant Kafka

    Visitor->>CDN: GET /xY9aQ2
    alt CDN hit
        CDN-->>Visitor: 302 with Location
    else CDN miss
        CDN->>Edge: GET /xY9aQ2
        Edge->>Cache: GET alias:xY9aQ2
        alt cache hit
            Cache-->>Edge: longUrl
        else miss
            Edge->>DB: SELECT long_url, expires_at, status FROM urls WHERE alias=$1
            DB-->>Edge: row
            Edge->>Cache: SET alias:xY9aQ2 (TTL 1h)
        end
        alt expired
            Edge-->>CDN: 410 Gone
        else
            Edge->>Kafka: produce click event (fire and forget)
            Edge-->>CDN: 302 Location: longUrl
            CDN-->>Visitor: 302
        end
    end
```

## 3. Range Allocation

```mermaid
sequenceDiagram
    participant Gen as AliasGenerator (node N1)
    participant Range as RangeAllocator
    participant DB

    Gen->>Range: reserve(100000)
    Range->>DB: SELECT pg_advisory_lock(1); SELECT nextval('alias_counter');
    DB-->>Range: nextStart (e.g., 27,300,000,000)
    Range->>DB: UPDATE counter SET value = value + 100000
    Range-->>Gen: { start: 27_300_000_000, end: 27_300_099_999 }
    loop next() called
        Gen->>Gen: cursor++; encode(cursor) -> base62
    end
    Note over Gen: when cursor > end → reserve new range
```

## 4. Analytics Pipeline

```mermaid
sequenceDiagram
    participant Edge
    participant Kafka
    participant Agg as Aggregator
    participant CH as ClickHouse
    participant Redis

    Edge->>Kafka: ClickEvent{id, alias, ts, ip, ua, country}
    Kafka->>Agg: consume
    Agg->>Agg: dedupe by id
    Agg->>CH: INSERT batch (every 5s)
    Agg->>Redis: HINCRBY clicks:alias:day +1 (live counter)
```

## 5. Custom Alias Collision

```mermaid
sequenceDiagram
    actor U1
    actor U2
    participant API
    participant DB
    par
        U1->>API: POST /urls { customAlias: 'launch' }
    and
        U2->>API: POST /urls { customAlias: 'launch' }
    end
    API->>DB: INSERT alias='launch' ON CONFLICT DO NOTHING
    DB-->>API: 1 row (U1)
    API->>DB: INSERT alias='launch' ON CONFLICT DO NOTHING
    DB-->>API: 0 rows (U2)
    API-->>U1: 201
    API-->>U2: 409 ALIAS_TAKEN
```

## 6. Expiry Sweeper

```mermaid
sequenceDiagram
    participant Cron as ExpirySweeper
    participant DB
    participant Cache

    loop nightly
        Cron->>DB: SELECT alias FROM urls WHERE expires_at < now() AND status='ACTIVE' LIMIT 10000
        Cron->>DB: UPDATE urls SET status='EXPIRED' WHERE alias=ANY($1)
        Cron->>Cache: DEL alias:* for affected
    end
```
