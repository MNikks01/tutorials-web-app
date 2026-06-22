# Netflix — Sequence

## Play

```mermaid
sequenceDiagram
    actor Viewer
    participant App
    participant API
    participant DRM
    participant CDN
    App->>API: getEpisode(epId)
    API->>API: entitlement check (subscription, region, rating)
    API-->>App: manifest + license token
    App->>DRM: license(token)
    DRM-->>App: keys
    App->>CDN: GET segments
    CDN-->>App: bytes
```

## Resume

```mermaid
sequenceDiagram
    participant App
    participant API
    loop every 30s
      App->>API: PUT /progress {episodeId, positionSec}
    end
```
