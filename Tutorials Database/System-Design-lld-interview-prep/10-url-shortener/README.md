# URL Shortener (Bit.ly / TinyURL)

> Companies: Google, Amazon, Atlassian, Bit.ly, Stripe. Tests hashing, base-62 encoding, counter generation, caching, and read-heavy scaling.

## 1. Problem Statement

Design a service that converts a long URL into a short, opaque alias (e.g., `https://short.ly/xY9aQ2`). Visiting the short URL redirects to the original. Support analytics (click counts), custom aliases, and expiry.

**Constraints:** trillions of mappings over time; sub-50 ms redirect p99; very read-heavy (~100:1 read:write).
**Assumptions:** alias length ≤ 10 chars; URL ≤ 2048 chars; clicks tracked at second granularity.

## 2. Requirement Gathering

### Functional
- POST a long URL → return a short alias.
- GET short alias → 301/302 redirect to long URL.
- Support custom aliases (user-chosen).
- Support expiry (TTL).
- Per-alias click count (and basic stats: by hour/day/country).
- Delete alias.
- Domain blacklist (malware/phishing).

### Non-Functional
- Redirect p99 < 50 ms.
- Reads >> writes (100:1 typical).
- 99.99% availability.
- No collisions for generated aliases.

### Extended
- QR code generation.
- Geo/UA-targeted destinations.
- A/B testing on destination.
- Rate-limited preview.

### Out of Scope
- Bidding for vanity domains.
- Affiliate URL rewriting.

## 3. Capacity Estimation
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **Url** | (alias, longUrl, ownerId?, createdAt, expiresAt?, isCustom) |
| **ClickEvent** | (alias, ts, ip-hash, ua, referer, country) |
| **AliasGenerator** | Mints short aliases |
| **Encoder** | Base-62 encode/decode |
| **Cache** | alias → longUrl |
| **Blacklist** | Domains rejected |
| **AnalyticsAggregator** | Rolls up click events |

## 5. Domain Model

Two key sub-problems:
1. **Mint a short alias** that's unique, opaque, and short.
2. **Resolve** an alias to a long URL fast (read-dominated).

For minting: a **counter** issues monotonic IDs; **Base-62 encode** turns the ID into a 7-char alias. Counters are sharded (range allocation per node) to avoid contention. Custom aliases bypass the counter and go through a `INSERT ... ON CONFLICT` insert.

For resolving: aliases are cached aggressively (LRU + Redis). On miss, DB lookup → cache backfill.

Click events are written to a buffer (Kafka) and aggregated asynchronously.

## 6. UML Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram

Aliases don't have rich state, but the lifecycle is:

```mermaid
stateDiagram-v2
    [*] --> ACTIVE
    ACTIVE --> EXPIRED: now > expiresAt
    ACTIVE --> DELETED: user deletes
    EXPIRED --> [*]
    DELETED --> [*]
```

## 9. API Design
See [`api-design.md`](./api-design.md).

## 10. Database Design
See [`database-design.md`](./database-design.md).

## 11. Design Patterns Used

| Pattern | Where | Why |
|---|---|---|
| **Strategy** | `IAliasGenerator` (CounterBase62, HashBased, Random) | Pluggable minting. |
| **Singleton** | `AliasGenerator` per node (with reserved range) | One source of monotony per node. |
| **Adapter** | `IAnalyticsSink` (Kafka, Kinesis, S3) | Swap analytics backends. |
| **Cache-Aside** | Redis → DB pattern | Standard high-read pattern. |
| **Observer** | Click events emitted to analytics | Decouple. |
| **Factory** | `UrlFactory.from(input)` | Validate + construct. |
| **Decorator** | `BlacklistDecorator(generator)` | Reject blacklisted domains. |

## 12. SOLID

- **SRP**: `AliasGenerator` only mints; `Resolver` only resolves; `Analytics` only aggregates.
- **OCP**: new generators implement `IAliasGenerator`.
- **LSP**: every generator returns a 6–10 char unique alias.
- **ISP**: `IAliasReader` vs `IAliasWriter`.
- **DIP**: `RedirectService` depends on `IAliasResolver`, not on Redis directly.

## 13. Concurrency Handling

**Hazards:**
1. **Two requests for same custom alias.**
   `INSERT ... ON CONFLICT` lets the loser get a clear 409.
2. **Two nodes mint same auto alias.**
   Per-node **range allocator**: each node grabs a range of, say, 100K from a global Postgres sequence; mints from its local counter. Ranges never overlap.

**No distributed locks needed** for hot paths — read path is idempotent, write path is rare.

Click writes: at-least-once delivery to Kafka; analytics tolerates duplicates (use event id for dedup).

## 14. Scalability

- **Read-heavy:** CDN edge cache + Redis + DB → most reads end at the edge.
- **Write path** rare; single Postgres comfortably handles thousands of writes/sec, sharded by `alias` prefix if huge.
- **Click events** through Kafka → batch into ClickHouse / BigQuery for analytics.
- **DNS-level multi-region** with anycast for the short domain.

## 15. Reliability

- Aliases are write-once (immutable mapping); no concurrency issues on resolve.
- Idempotency on create (request → same long URL → same alias).
- Cache-aside with TTL; never serves stale-deleted aliases past TTL.
- Analytics pipeline tolerates retries via event idempotency.

## 16. Security

- Anti-phishing: SafeBrowsing check before saving.
- Rate limit creates (per IP / user).
- HTTPS-only redirects.
- Optional captcha for anonymous creates.
- Strip dangerous URL schemes (`javascript:`, `data:`).
- Audit log for delete/edit.

## 17. Extensibility

- Custom domains per customer → routing layer maps domain → aliases scope.
- QR codes → on-the-fly generation cached.
- Geo-targeting → resolver consults GeoIP + targets table.
- Bulk import → CSV → Kafka → batch processor.

## 18. Tradeoffs

| Decision | Alternative | Why |
|---|---|---|
| Counter + Base-62 | Hash truncation (MD5 prefix) | Counter guarantees no collision; hash can collide and needs retry |
| Range allocation per node | Distributed counter | Range avoids per-mint network call |
| Cache-aside Redis | Write-through cache | Cache-aside survives Redis outages with degraded latency |
| 301 (permanent) vs 302 (temporary) | — | 302 lets us track every click; 301 lets browsers cache hard |
| Append-only click event log | In-place counter on alias row | Append-only scales linearly; counter has hot rows |

## 19. Interview Discussion

**Q: How do you generate the short alias?**
A: Distributed counter + base-62. Each node reserves a range of 100K from a global sequence; mints from its local counter. No collisions, no coordination on hot path.

**Q: Why not MD5(long URL)[0:7]?**
A: Collisions. Different URLs hash to same prefix; you need retry-on-conflict. The counter approach is collision-free by design.

**Q: How do you handle 100K rps reads?**
A: Edge CDN cache hits most. Redis catches the rest. DB sees only cache misses (~1%). p99 < 50ms easy.

**Q: What if the counter node dies?**
A: It loses up to 100K unused IDs in its reservation — wasted but not incorrect. Next node reservation skips that range.

**Q: How do you support custom aliases?**
A: `INSERT INTO urls (alias, long_url) VALUES (...) ON CONFLICT DO NOTHING`. If 0 rows → 409 ALIAS_TAKEN.

**Q: How do you track clicks?**
A: Each redirect publishes a `ClickEvent` to Kafka. Aggregator rolls into per-hour counters in ClickHouse/BigQuery. Live counter in Redis (best-effort) for the UI.

**Q: How would you implement expiry?**
A: `expiresAt` column + lazy check at resolve time + nightly sweeper deletes expired rows.

**Q: How big a counter do you need?**
A: 62^7 ≈ 3.5 trillion aliases — enough for decades.

## 20. Evolution Roadmap

**v1** — single region, single Postgres, counter + base-62, no analytics.
**v2** — Redis cache, click events, basic analytics dashboard.
**v3** — multi-region anycast, custom domains, geo-targeting, A/B tests.
**v4** — ML link-safety, advanced fraud detection, premium analytics SDK.

## 21. Production Grade Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Unit Tests

- Base-62 encode/decode round-trip.
- Auto alias is unique across 1 M mints.
- Custom alias collision → 409.
- Resolve hits cache, then DB.
- Expired alias returns 410.
- Blacklisted domain rejected at create.
- Per-node range exhausted → grabs new range.
- Click event published exactly once at aggregator level (dedupe by id).

## 23. Key Learnings

- Short-link service is mostly about **fast reads** — CDN + Redis carry the load.
- **Counter + Base-62** beats hashing for guaranteed uniqueness.
- **Range allocation** scales counter generation horizontally.
- **Cache-aside** survives outages with bounded blast radius.
- **Click analytics** is async — never block redirects on analytics writes.
- Tiny aliases hide a lot of edge cases: malicious URLs, custom domains, rate-limiting, fraud.
