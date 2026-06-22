# Music — Sequence

## Play

```mermaid
sequenceDiagram
    actor U
    participant API
    participant CDN
    U->>API: play(trackId)
    API->>API: entitlement
    API-->>U: streamUrl
    U->>CDN: GET stream
```

## Queue Sync

```mermaid
sequenceDiagram
    actor PhoneApp
    actor DesktopApp
    participant API
    PhoneApp->>API: addToQueue(t1)
    API->>API: persist queue
    API->>DesktopApp: queue updated push
```
