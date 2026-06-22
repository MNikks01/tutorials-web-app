# YouTube (Video Upload + Streaming)

> Companies: YouTube, TikTok, Instagram, Twitch. Tests transcoding, CDN, ABR, search/recs.

## 1. Problem Statement

Users upload videos; system transcodes to multiple resolutions; serves via CDN with adaptive bitrate; tracks views; recommends; supports comments + likes.

## 2. Requirements

### Functional
- Upload + transcode.
- Stream with HLS/DASH adaptive bitrate.
- Browse/search.
- Likes/dislikes/comments.
- Recommendations.
- Live streaming (out of v1).

### Non-Functional
- Start-of-playback < 1s.
- Buffering rare.
- 99.95% uptime.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **Video** (id, ownerId, status, ladder, totalSeconds).
- **Variant** (resolution, codec, segmentList).
- **UploadSession** (resumable).
- **ViewEvent** (videoId, userId, ts).
- **TranscodeJob**.
- **Comment**, **Like**.

## 5. Domain Model

Pipeline: upload → object store → transcode jobs per resolution → publish manifests → CDN serves.

Adaptive bitrate via HLS/DASH manifest.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Video: UPLOADED → TRANSCODING → READY → BLOCKED.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (transcoder), Adapter (CDN provider), Observer (transcode events), Composite (manifest), State (video lifecycle).

## 12. SOLID
Standard.

## 13. Concurrency
- Transcode jobs parallelizable per variant.
- View counters via Redis HINCRBY.

## 14. Scalability
- CDN handles bandwidth.
- Object storage for source + variants.
- Search via ES.

## 15. Reliability
- Resumable uploads.
- Retry transcode on worker fail.

## 16. Security
- Geoblocking.
- Signed URLs.

## 17. Extensibility
- New codecs.
- Live streaming.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Pre-transcode ladder | On-demand | Latency to first frame |
| HLS + DASH both | One | iOS/Android compat |

## 19. Interview Discussion

**Q: How does ABR work?**
A: Manifest lists variants; player chooses based on bandwidth/CPU.

**Q: Hot videos?**
A: CDN cache; multiple CDN providers; pre-warm.

## 20. Roadmap
v1 — upload + transcode + stream.
v2 — recs + comments + likes.
v3 — live + premieres.
v4 — shorts + ads.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Upload triggers transcode.
- Manifest references all variants.
- View counter increments idempotently.
