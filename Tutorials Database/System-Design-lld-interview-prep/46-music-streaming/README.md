# Music Streaming (Spotify / Apple Music)

> Companies: Spotify, Apple, Amazon Music, Tidal. Tests playlist + queue + radio + lyrics + offline.

## 1. Problem Statement

Subscriber music: search, play, playlists, queue, radio, social sharing, lyrics, offline cache.

## 2. Requirements

### Functional
- Catalog (tracks, albums, artists).
- Search.
- Playlists + collaborative.
- Queue / Up Next.
- Radio (algorithmic).
- Offline cache (DRM).
- Lyrics + canvas.

### Non-Functional
- Sub-200ms search.
- Sub-1s playback.
- 99.95% uptime.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities
- **Track**, **Album**, **Artist**.
- **Playlist**, **Queue**.
- **Radio Seed**.
- **PlaybackSession** (device, current track, position).
- **Lyrics**.

## 5. Domain Model

Library = catalog. Playback session per device; resumes on switch. Queue maintained server-side for cross-device.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
PlaybackSession: PLAYING / PAUSED / IDLE.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (radio algorithm), Observer (now playing → friends), State (PlaybackSession), Adapter (DRM).

## 12. SOLID
Standard.

## 13. Concurrency
Per-device session; queue mutation CAS.

## 14. Scalability
CDN for audio; catalog cached at edge.

## 15. Reliability
Resumable.

## 16. Security
DRM for downloads.

## 17. Extensibility
Podcasts; video tracks.

## 18. Tradeoffs
- Stream vs download — both supported; DRM enables offline.

## 19. Interview Discussion

**Q: Cross-device queue?**
A: Server holds queue; clients sync.

**Q: Radio seed?**
A: ML embedding nearest neighbors.

## 20. Roadmap
v1 — catalog + play.
v2 — playlists + queue.
v3 — radio + recs.
v4 — podcasts + collaborative.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Queue mutation reflects across devices.
- Resume after pause.
