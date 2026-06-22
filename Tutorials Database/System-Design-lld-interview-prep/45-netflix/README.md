# Netflix (VOD Streaming)

> Companies: Netflix, Prime Video, Disney+, Hotstar. Tests catalog, entitlement, ABR, recommendations, multi-region CDN.

## 1. Problem Statement

Subscriber-based VOD with personalized recommendations, multi-device playback, profiles, geoblocking, parental controls, downloads.

## 2. Requirements

### Functional
- Catalog (titles, seasons, episodes).
- Personalized homepage / recs.
- Playback with resume.
- Multiple profiles.
- Geoblocking + content rights.
- Downloads (DRM-protected).
- Trick play (seek thumbs).

### Non-Functional
- Start time < 2s.
- 99.99% uptime.
- 4K HDR support.

### Out of scope
- Recommendation ML internals.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Title** (movie or series) |
| **Season**, **Episode** |
| **Asset** | (resolution, codec, drm, url, region) |
| **Subscription** | active plan + countries |
| **Profile** | per-user-on-account |
| **WatchProgress** | (profileId, episodeId, positionSec) |
| **Rights** | (titleId, region, fromDate, toDate) |
| **CDN** | region-aware |

## 5. Domain Model

Open Connect CDN serves bytes. Control plane: catalog, recs, playback session.

Playback: client requests license → DRM server checks entitlement, region, parental, returns license key.

Resume: WatchProgress upserted every 30s.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (recs algorithm), Adapter (DRM systems), Decorator (regional filters), Composite (Title → Seasons → Episodes).

## 12. SOLID
Standard.

## 13. Concurrency
Resume update lock-free (last-write-wins per device).

## 14. Scalability
- Open Connect CDN.
- Per-region catalog cache.

## 15. Reliability
- Multi-region active-active.
- Chaos engineering culture.

## 16. Security
- DRM (Widevine/PlayReady/FairPlay).
- Geoblocking.

## 17. Extensibility
- Live events.
- Interactive (Bandersnatch-style).

## 18. Tradeoffs
- Own CDN vs commercial — Netflix runs Open Connect for cost + control.

## 19. Interview Discussion

**Q: How does playback start fast?**
A: Pre-fetch manifest while user hovers; start with lower bitrate; switch up.

**Q: Geoblocking?**
A: Rights table per region; entitlement service checks.

## 20. Roadmap
v1 — VOD catalog.
v2 — multi-profile, downloads.
v3 — live events.
v4 — interactive.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Region mismatch denies playback.
- Resume position survives restart.
- Profile isolation correct.
