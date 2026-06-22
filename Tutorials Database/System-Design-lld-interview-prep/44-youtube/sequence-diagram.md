# YouTube — Sequences

## Upload + Transcode

```mermaid
sequenceDiagram
    actor U
    participant API
    participant S3
    participant Kafka
    participant Worker
    participant CDN
    U->>API: POST /uploads (create session)
    API-->>U: signed PUT URL
    U->>S3: PUT chunks
    U->>API: complete
    API->>Kafka: TranscodeJob per variant
    par
      Worker->>S3: read source
      Worker->>Worker: ffmpeg → HLS variant
      Worker->>S3: write segments
    end
    API->>API: assemble master manifest
    API->>CDN: pre-warm
    API->>DB: video.status=READY
```

## Play

```mermaid
sequenceDiagram
    actor Viewer
    participant CDN
    Viewer->>CDN: GET master.m3u8
    CDN-->>Viewer: manifest
    loop per segment
      Viewer->>CDN: GET seg.ts
    end
```
