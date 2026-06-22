# Module 16 — System Design

> This is the flagship module for Nikhil's interview goal. Section 1–4 cover the *framework and theory* of system design (the template applied generically). Section 7 applies that framework to eight classic system design problems at the depth expected in a Senior/Staff interview. See also `System-Design-Guide.md` at the course root for the step-by-step interview framework.

---

## 1. Theory

### 1.1 Definition

**System Design** is the process of defining the architecture, components, data models, APIs, and interactions of a software system to satisfy specified functional requirements (what it does) and non-functional requirements (scale, latency, availability, consistency, cost) — *before* (and while) writing the code that implements it.

### 1.2 History

System design as an interview discipline grew out of the realization that **coding ability and architecture ability are different skills** — a candidate who can implement a balanced binary tree may never have reasoned about what happens when a service needs to handle 50,000 requests/second across three continents. Google, Amazon, and Facebook popularized "design X" interviews in the 2000s–2010s; by the 2020s it's the primary signal for Senior+ backend roles industry-wide (per the 2026 research report — Section 4).

### 1.3 Purpose

System design exists to **make tradeoffs explicit before they're expensive to change**. Every real system embodies dozens of tradeoffs (consistency vs. availability, cost vs. latency, simplicity vs. flexibility) — the discipline is about making those choices deliberately, with reasoning that can be revisited as requirements change.

### 1.4 Internal "Architecture" — A Framework for Any System Design Problem

```
1. CLARIFY REQUIREMENTS
   - Functional: what must the system DO (core user-facing features)?
   - Non-functional: scale (users, QPS, data volume), latency targets,
     availability target (99.9%? 99.99%?), consistency needs

2. ESTIMATE SCALE (back-of-envelope)
   - DAU/MAU -> requests/sec (read & write separately)
   - Data volume per day/year -> storage growth
   - Read:Write ratio -> informs caching/replication strategy

3. HIGH-LEVEL DESIGN
   - Draw boxes: client, load balancer, API layer, services, databases,
     caches, queues, CDN
   - Define core APIs (request/response shapes)

4. DATA MODEL
   - Choose SQL vs NoSQL per entity based on access patterns
   - Define schema / key design

5. DEEP DIVE (the part that differentiates Senior from Staff)
   - Pick 1-3 components and go deep: how does the feed get generated?
     how is the URL shortener's ID made unique across servers?
     how do you handle the celebrity/hot-key problem?

6. IDENTIFY BOTTLENECKS & SCALE
   - Where does this design break first as load grows 10x, 100x?
   - Apply caching, sharding, async processing, CDN as needed

7. ADDRESS NON-FUNCTIONAL CONCERNS
   - Security, monitoring, cost, multi-region, disaster recovery
```

### 1.5 Real-World Usage

Every system in Section 7 below is a simplified version of a real production system — the goal is not to reproduce Instagram's actual architecture (which involves thousands of engineers and decades of evolution) but to demonstrate the *reasoning process* that would lead to a defensible design under interview time constraints (typically 45 minutes).

---

## 2. Visual Explanations — Generic Building Blocks Reused Across Designs

```
                          ┌─────────────┐
                          │     CDN      │ (static assets, media)
                          └──────┬──────┘
                                 │
┌────────┐    ┌─────────────────▼─────────────────┐
│ Client │───▶│         Load Balancer / API Gateway │
└────────┘    └─────────────────┬─────────────────┘
                                 │
            ┌────────────────────┼────────────────────┐
            ▼                    ▼                    ▼
     ┌─────────────┐      ┌─────────────┐      ┌─────────────┐
     │ Service A    │      │ Service B    │      │ Service C    │
     │ (stateless,  │      │ (stateless,  │      │ (stateless,  │
     │  horizontally│      │  horizontally│      │  horizontally│
     │  scaled)     │      │  scaled)     │      │  scaled)     │
     └──────┬──────┘      └──────┬──────┘      └──────┬──────┘
            │                    │                    │
     ┌──────▼──────┐      ┌──────▼──────┐      ┌──────▼──────┐
     │ Cache (Redis)│      │  Database    │      │ Message Queue│
     └─────────────┘      │ (sharded/    │      │ / Event Bus  │
                           │  replicated) │      └──────┬──────┘
                           └─────────────┘             │
                                                  ┌──────▼──────┐
                                                  │ Background   │
                                                  │ Workers      │
                                                  └─────────────┘
```

### 2.1 Scale Estimation Cheat Sheet

```
1 million users, each makes 10 requests/day
  -> 10M requests/day -> ~115 requests/sec average
  -> peak traffic is often 3-5x average -> design for ~500 req/sec

1 KB per record x 100M records = 100 GB (fits on a single modern DB with room to grow)
1 KB per record x 10B records = 10 TB (needs sharding or a horizontally-scalable store)

Read-heavy systems (social feeds, content sites): read:write often 100:1 to 1000:1
  -> caching is the highest-leverage optimization
Write-heavy systems (logging, metrics, IoT): optimize ingestion path (queues, LSM-tree stores)
```

---

## 3. Code Examples

Most "code" in system design interviews is API contracts and core algorithm sketches, not full implementations. The examples below show the level of code expected.

### 3.1 Beginner — Defining the Core API Contract First

```typescript
// Before any architecture diagram, define what the system DOES via its API.
// Example: URL Shortener core API

// POST /shorten
interface ShortenRequest { longUrl: string; customAlias?: string; expiresAt?: string }
interface ShortenResponse { shortUrl: string; longUrl: string; createdAt: string }

// GET /:code -> 302 redirect to longUrl (most common access pattern)
```

### 3.2 Intermediate — Base62 ID Generation for a URL Shortener

```typescript
// Converts a numeric ID (e.g., an auto-increment from a DB or distributed counter)
// into a short alphanumeric code - the core algorithm behind URL shorteners.

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export function encodeBase62(num: number): string {
  if (num === 0) return BASE62[0];
  let result = "";
  let n = num;
  while (n > 0) {
    result = BASE62[n % 62] + result;
    n = Math.floor(n / 62);
  }
  return result;
}

// 62^7 ≈ 3.5 trillion unique codes with 7 characters - plenty of headroom
console.log(encodeBase62(125)); // "21"
```

### 3.3 Advanced — Distributed ID Generation (Twitter Snowflake-style)

```typescript
// Generating unique IDs WITHOUT a central counter (which would bottleneck writes
// across shards) - used by Twitter, Instagram, Discord for post/message IDs.

// 64-bit ID layout: [41 bits timestamp][10 bits machine/shard ID][12 bits sequence]
const EPOCH = 1700000000000; // custom epoch (ms) to maximize usable range

class SnowflakeGenerator {
  private sequence = 0;
  private lastTimestamp = -1;

  constructor(private machineId: number) {} // 0-1023, assigned per server/shard

  nextId(): bigint {
    let timestamp = Date.now();

    // Clock moved backwards (e.g., NTP step). Generating IDs now risks duplicates or
    // non-monotonic IDs, so refuse rather than corrupt the ID space. Production systems
    // either reject for the (tiny) skew window or use a monotonic clock source.
    if (timestamp < this.lastTimestamp) {
      throw new Error(`Clock moved backwards by ${this.lastTimestamp - timestamp}ms; refusing to generate ID`);
    }

    if (timestamp === this.lastTimestamp) {
      this.sequence = (this.sequence + 1) & 0xfff; // 12 bits = 4096 IDs/ms
      if (this.sequence === 0) {
        // exhausted this millisecond's sequence space - wait for next ms
        while (Date.now() <= timestamp) {}
        timestamp = Date.now();
      }
    } else {
      this.sequence = 0;
    }
    this.lastTimestamp = timestamp;

    const id =
      (BigInt(timestamp - EPOCH) << 22n) |
      (BigInt(this.machineId) << 12n) |
      BigInt(this.sequence);
    return id;
  }
}

// Benefits: IDs are roughly time-sortable (useful for pagination), generated
// locally with no network round-trip, and globally unique across thousands of
// machines without coordination.
```

### 3.4 Production — Fan-out Strategy Sketch for a Social Feed

```typescript
// Two strategies for "what does my home feed show":
//
// FAN-OUT ON WRITE (push model): when user posts, immediately write the post
//   into every follower's feed (e.g., a Redis list per user).
//   - Fast reads (feed is precomputed)
//   - Expensive writes for celebrities with millions of followers ("celebrity problem")
//
// FAN-OUT ON READ (pull model): when a user opens their feed, query posts from
//   everyone they follow and merge.
//   - Cheap writes
//   - Expensive reads, especially for users following many people
//
// PRODUCTION HYBRID: fan-out on write for normal users, fan-out on read
// (merged at request time) for celebrity accounts.

interface Post { id: string; authorId: string; timestamp: number; /* ... */ }
const parsePost = (raw: string): Post => JSON.parse(raw);

async function getHomeFeed(userId: string): Promise<Post[]> {
  const precomputedFeed = await redis.lrange(`feed:${userId}`, 0, 49); // fan-out-on-write results

  const celebrityFollows = await getFollowedCelebrities(userId); // small list
  const celebrityPosts = await Promise.all(
    celebrityFollows.map((c) => getRecentPosts(c.id, 10))
  );

  // Merge, DEDUPE by post id (a post can appear in both the precomputed feed and the
  // celebrity pull), sort by timestamp, return top N.
  const byId = new Map<string, Post>();
  for (const p of [...precomputedFeed.map(parsePost), ...celebrityPosts.flat()]) {
    byId.set(p.id, p);
  }
  return [...byId.values()].sort((a, b) => b.timestamp - a.timestamp).slice(0, 50);
}
```

---

## 4. Production Notes (General, applies across all designs in Section 7)

### Performance
- Cache aggressively for read-heavy systems; cache invalidation strategy is part of the design, not an afterthought.
- CDN for all static/media content — never serve images/video from application servers.

### Reliability
- Every design should identify its **single points of failure** and how they're eliminated (replication, multi-AZ, multi-region).
- Define what happens during a partial outage — graceful degradation (e.g., "show cached feed if the ranking service is down") beats full outage.

### Security
- Authentication/authorization at the API gateway layer.
- Rate limiting per design to prevent abuse (especially for write-heavy endpoints like posting, messaging).

### Cost
- Storage tiering: hot data (recent posts, active chats) on fast/expensive storage; cold data (old posts, archived media) on cheap object storage.

### Monitoring
- Every design needs: request latency (p50/p95/p99) per major API, error rates, queue depths for async processing, cache hit ratios.

---

## 5. Interview Questions (Meta-level — about system design itself)

**Junior**
1. What's the difference between functional and non-functional requirements?
2. Why would you cache data, and what's the downside of caching?

**Mid-Level**
3. How do you estimate the number of servers needed for a service handling 10,000 requests/second?
4. What's the difference between vertical and horizontal scaling?

**Senior**
5. How do you decide between SQL and NoSQL for a given entity in a system design?
6. Walk through how you'd identify the bottleneck in a design as load increases by 100x.

**Staff**
7. How do you design a system to be evolvable — i.e., the initial version is simple, but you can scale specific components later without a rewrite?
8. How do you communicate and justify a tradeoff (e.g., eventual consistency) to a non-technical stakeholder who wants "always correct, always fast, always cheap"?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Jumping straight to architecture diagrams without clarifying requirements | Eagerness to show technical knowledge | Designs a system for the wrong problem (e.g., over-engineers for a scale that isn't required) | Always start with functional + non-functional requirements and scale estimation |
| Designing for "Google scale" by default | Pattern-matching to famous systems | Massive over-engineering for systems that will have 10K users, not 10B | Match design to the STATED scale; mention how it would evolve at higher scale |
| No data model / schema discussion | Treating system design as "just boxes and arrows" | Misses a core evaluation criterion — how data is structured drives everything else | Always define key entities, relationships, and chosen DB type with reasoning |
| Ignoring failure modes | Happy-path thinking | Reviewers specifically probe "what if this service goes down" — silence here is a red flag at Senior+ | Proactively call out single points of failure and mitigations |
| Treating the interview as a monologue | Nervousness, over-preparation of a "script" | Misses signal on collaboration; might design something the interviewer didn't ask for | Treat it as a discussion — check assumptions, ask clarifying questions throughout |

---

## 7. Worked System Designs

Each design follows the framework from Section 1.4. Depth is calibrated to a 45-60 minute Senior/Staff interview — enough to demonstrate the reasoning, not exhaustive production specs (those live in Module 26 Capstones for the projects that overlap).

---

### 7.1 URL Shortener (e.g., bit.ly)

**Requirements**
- Functional: shorten a long URL; redirect short URL → long URL; optional custom alias; optional expiry.
- Non-functional: 100M URLs created/month, 10:1 read:write ratio (1B redirects/month ≈ ~400 req/sec average, design for ~2000 req/sec peak); redirect latency <50ms; URLs must not collide.

**High-Level Design**
```
Client -> Load Balancer -> API Service -> [Cache (Redis): code -> longUrl]
                                        -> [DB: codes table]
                          -> ID Generator (Snowflake-style, Section 3.3)
```

**Data Model**
- `urls(code PK, long_url, user_id, created_at, expires_at)` — Postgres, simple key-value access pattern; could equally be DynamoDB/Mongo since there's no relational query need beyond lookup-by-code.
- Cache: Redis `code -> long_url`, TTL aligned with expiry; cache-aside pattern (Module 09).

**Deep Dive: Code Generation**
- Option A: hash the long URL (MD5) → take first 7 chars → Base62. Collision risk requires a uniqueness check + retry — extra DB round trip on collision.
- Option B (chosen): Snowflake-style distributed counter → Base62 encode. No collisions, no extra lookups, generation is local to each server.
- Custom aliases: separate uniqueness check against the `urls` table at creation time (low write volume, acceptable extra query).

**Bottlenecks & Scale**
- Redirects (`GET /:code`) dominate traffic → cache hit ratio is the critical metric; with a good TTL and LRU eviction, >95% hit ratio is realistic since URL access follows a power-law (a small fraction of URLs get most clicks).
- At very high scale, shard the `urls` table by `code` prefix or hash — reads are single-key lookups, so sharding doesn't complicate queries.

**Tradeoffs**
- 302 (temporary) vs 301 (permanent) redirect: 301 lets browsers cache the redirect, reducing server load — but then you can't change the destination or track clicks. Most shorteners use 302 to preserve analytics.

---

### 7.2 WhatsApp (Messaging)

**Requirements**
- Functional: 1:1 and group messaging, online/offline delivery, message ordering, read receipts, media sharing.
- Non-functional: billions of messages/day; delivery latency <1s for online users; messages must not be lost; eventual delivery for offline users.

**High-Level Design**
```
Client (persistent WebSocket) -> Gateway/Connection Servers (stateful, track which
   server holds which user's socket) -> Message Service -> Message Store (per-conversation)
                                       -> Presence Service (Redis: userId -> online/serverId)
                                       -> Push Notification Service (for offline users)
```

**Data Model**
- `messages` partitioned by `conversation_id` (Cassandra/DynamoDB-style wide-column store — append-mostly, time-ordered access pattern fits LSM-trees well).
- `conversations(id, participant_ids, last_message_at)` for conversation list.
- Message IDs: Snowflake-style for global ordering within a conversation without a central counter.

**Deep Dive: Delivery & Ordering**
- Each client maintains a persistent WebSocket to a "connection server." Presence service (Redis) maps `userId -> connectionServerId`.
- Sender → Message Service writes message to durable store FIRST (durability before delivery), then looks up recipient's connection server via presence service, and pushes over that server's socket if online.
- If recipient offline: message sits in their "inbox" (already durably stored); on reconnect, client syncs messages since `last_synced_message_id` (per-conversation sequence numbers enable simple "give me everything after X").
- Group messages: fan-out write to each participant's inbox at send time (acceptable since group sizes are bounded, unlike "followers" in Twitter).

**Bottlenecks & Scale**
- Connection servers are the scaling bottleneck for concurrent connections (each holds an open socket) — horizontally scaled, presence service routes between them.
- Message store sharded by `conversation_id` — all messages for one conversation co-located for efficient range queries (pagination through history).

**Tradeoffs**
- Strong ordering *within* a conversation (sequence numbers) but no global ordering across conversations needed — scoping the consistency requirement to what users actually perceive is the key insight.
- End-to-end encryption (real WhatsApp) means the server can't read message content — affects search, backup, and moderation design, but is out of scope for this simplified version.

---

### 7.3 Instagram (Photo Sharing + Feed)

**Requirements**
- Functional: upload photos/videos, follow users, view a home feed of followed accounts' posts, like/comment.
- Non-functional: 500M DAU, 100M posts/day; feed load <200ms; read-heavy (feed views vastly exceed posts).

**High-Level Design**
```
Client -> CDN (media) 
       -> API Gateway -> Post Service -> Object Storage (S3) for media
                       -> Feed Service -> Redis (precomputed feeds, fan-out-on-write)
                       -> Graph Service (follow relationships) -> Graph DB or Postgres
                       -> Media Processing Pipeline (async: resize, transcode) via Queue
```

**Data Model**
- `posts(id, user_id, media_url, caption, created_at)` — sharded by `user_id`.
- `follows(follower_id, followee_id)` — needs efficient "who does X follow" and "who follows X"; Postgres with indexes on both columns works to a large scale; beyond that, a graph-oriented store or denormalized follow-lists in Redis.
- Media files in S3/object storage, never in the primary DB.

**Deep Dive: Feed Generation (the celebrity problem)**
- Fan-out-on-write (Section 3.4): on new post, push post ID into each follower's feed list (Redis). Fast reads.
- **Celebrity problem:** a user with 50M followers would trigger 50M writes per post — infeasible.
- **Hybrid solution:** for accounts above a follower threshold, do NOT fan out on write. Instead, at read time, merge the requesting user's precomputed feed with recent posts from celebrities they follow (small list, cheap to query directly).

**Deep Dive: Media Pipeline**
- Upload → store original in S3 → enqueue processing job → workers generate thumbnails/resized versions/video transcodes → update post record with processed URLs → CDN serves processed assets.
- This is async specifically so the upload API responds quickly; the post might show a "processing" placeholder briefly.

**Bottlenecks & Scale**
- Feed read path: Redis cluster sharded by `user_id` for feed lists.
- Media storage and CDN cost dominate infrastructure spend at this scale — image/video compression strategy is a real cost lever.

**Tradeoffs**
- Feed is eventually consistent — a post might take a few seconds to appear in all followers' feeds (acceptable for this product).

---

### 7.4 Uber (Ride-Hailing)

**Requirements**
- Functional: rider requests a ride, system matches with a nearby driver, real-time location tracking, fare calculation.
- Non-functional: low-latency matching (<5s), millions of concurrent location updates, geographic queries ("drivers within 2km").

**High-Level Design**
```
Driver apps -> Location Ingestion Service (high write throughput) -> Geo-Index (Redis Geo / 
                                                                       quadtree-based service)
Rider app -> Matching Service: query Geo-Index for nearby drivers
                              -> Dispatch (notify driver via push/WebSocket)
                              -> Trip Service -> DB (trip records)
                              -> Pricing Service (surge calculation)
```

**Data Model**
- Driver locations: NOT stored in the primary relational DB — far too high write volume (location pings every few seconds from millions of drivers). Stored in an in-memory geo-indexed structure (Redis `GEOADD`/`GEORADIUS`, or a custom quadtree/S2-geometry service).
- `trips(id, rider_id, driver_id, status, start_location, end_location, fare, created_at)` — Postgres, relatively low write volume (one row per trip, not per location ping).

**Deep Dive: Geospatial Indexing**
- Naive approach (scan all drivers, compute distance) is O(n) per request — infeasible at scale.
- **Quadtree / geohash approach:** divide the map into a grid; each cell has a short string ID (geohash) where nearby locations share prefixes. Index drivers by geohash cell. "Find nearby drivers" becomes a lookup of a handful of cells, not a full scan.
- Redis's `GEOADD`/`GEOSEARCH` implement this internally; at Uber's actual scale, a custom service (H3/S2 geometry) shards the index by region.
- Location updates are extremely high-volume and don't need durability beyond "the last few minutes" — an in-memory store with periodic snapshotting is the right tradeoff (losing the last location on a crash is acceptable; losing trip records is not).

**Deep Dive: Matching**
- Matching service queries the geo-index for drivers within an expanding radius (start small, expand if no drivers found), filters by driver status (available), ranks by ETA (not just raw distance — traffic matters), and dispatches a request to the top candidate with a short timeout before trying the next.

**Bottlenecks & Scale**
- Location ingestion is the highest-QPS path — write-optimized, sharded geographically (a driver in Tokyo never needs to be indexed alongside one in NYC).
- Matching is latency-sensitive and regional — run matching services per-region close to the geo-index shard for that region.

**Tradeoffs**
- Eventual consistency for driver locations (a driver might appear "1 second stale" on the map) is fine; trip state (accepted/in-progress/completed) needs strong consistency since it drives billing.

---

### 7.5 Netflix (Video Streaming)

**Requirements**
- Functional: browse catalog, stream video at adaptive quality, resume playback, recommendations.
- Non-functional: massive read traffic for video chunks (majority of internet traffic during peak hours in some regions), global low-latency delivery, high availability (streaming outages are highly visible).

**High-Level Design**
```
Client -> CDN (Open Connect - Netflix's own CDN, embedded in ISPs) -> Video Chunks
       -> API Gateway -> Metadata Service (catalog, user profiles) -> DB
                       -> Recommendation Service -> ML pipeline (offline-computed, served from cache)
                       -> Playback Service -> tracks resume position, adaptive bitrate manifest
Content Pipeline (offline): raw video -> Encoding/Transcoding (many resolutions/codecs) -> CDN origin
```

**Data Model**
- `videos(id, title, metadata...)`, `user_playback_state(user_id, video_id, position_seconds)` — high write volume (every few seconds during playback) but low value per write → write to a fast store (Cassandra-style) with eventual consistency; losing a few seconds of resume position is harmless.
- Catalog metadata: read-heavy, cached aggressively (CDN + application cache) — catalog changes are infrequent relative to read volume.

**Deep Dive: Video Delivery & Adaptive Bitrate**
- Each video is pre-encoded into multiple resolutions/bitrates (encoding pipeline runs offline, not on-demand — CPU-intensive transcoding must never be in the request path).
- Client requests a "manifest" (list of available quality chunks); as it plays, it monitors its own download speed and switches quality level chunk-by-chunk (adaptive bitrate streaming, e.g., HLS/DASH) — **the client does the adaptation, the server just serves pre-made chunks**, which is what makes this scalable.
- CDN placement is the dominant architectural decision: Netflix's Open Connect places caching appliances directly inside ISP networks — the "deep dive" insight is that for read-heavy, byte-heavy content, **where the bytes live physically matters more than any application-layer cleverness**.

**Bottlenecks & Scale**
- Origin servers (true source of video files) see a tiny fraction of traffic — CDN cache hit ratio for popular content approaches 100%.
- Metadata/API services are comparatively small-scale and can run on standard web-service architecture.

**Tradeoffs**
- Pre-computing recommendations offline (batch ML jobs writing results to a fast read store) vs. computing on-demand — offline wins for this use case because recommendations don't need to reflect the last 10 seconds of behavior, and on-demand ML inference at this read volume would be cost-prohibitive.

---

### 7.6 YouTube (Video Upload + Streaming + Search)

**Requirements**
- Functional: upload video, process into multiple formats, stream, search, comments, view counts.
- Non-functional: hundreds of hours of video uploaded per minute; view counts at massive scale; search latency <200ms.

**High-Level Design**
```
Upload -> Upload Service -> Raw storage (object storage) -> Transcoding Queue
                                                           -> Transcoding Workers (parallel,
                                                              per-resolution jobs) -> CDN origin
Playback -> CDN -> video chunks
View/Search -> Search Service (Elasticsearch-like index) 
             -> View Count Service (approximate counters, Module 09's "hot key" pattern)
```

**Deep Dive: View Count at Scale**
- A viral video can receive tens of thousands of view-increment events per second on a single row — a naive `UPDATE videos SET views = views + 1 WHERE id = X` becomes a massive hot-row contention point (the "hot key" problem from the Terminology Dictionary).
- **Solution:** buffer increments in memory/local counters per server, periodically (e.g., every few seconds) flush aggregated deltas to the DB, or use a dedicated counting service (e.g., Redis `INCR` with async flush to durable storage, or a CRDT-based counter for multi-region). Displayed counts are "approximately real-time," which is acceptable for this metric.

**Deep Dive: Transcoding Pipeline**
- Upload completes when the raw file lands in object storage — the API returns immediately ("processing").
- A queue of transcoding jobs (one per target resolution/codec) is consumed by a horizontally-scaled worker fleet (this is a textbook **Module 14** background job use case).
- Once all/enough renditions are ready, the video flips to "available" and becomes visible — this is why newly uploaded videos sometimes show "processing" for a few minutes.

**Bottlenecks & Scale**
- Transcoding is CPU/GPU-intensive and is the main "compute cost" driver — often the first place companies introduce spot/preemptible instances since jobs are retryable.
- Search index updates are asynchronous relative to upload — new videos may take a short time to become searchable.

**Tradeoffs**
- Storing every video in every resolution forever is expensive — less-popular videos may be transcoded to fewer resolutions or on-demand for the rare viewer requesting an unusual format.

---

### 7.7 Twitter/X (Microblogging)

**Requirements**
- Functional: post short messages (tweets), follow users, home timeline, likes/retweets, trending topics.
- Non-functional: extreme read:write ratio for popular accounts; timeline latency <200ms; "trending" needs near-real-time aggregation.

**High-Level Design**
```
Client -> API Gateway -> Tweet Service -> Tweet Store (sharded by tweet_id, Snowflake IDs)
                       -> Timeline Service -> Redis (fan-out-on-write feeds, same hybrid
                                               approach as Instagram 7.3)
                       -> Trends Service -> Stream processing (Kafka + windowed aggregation)
                       -> Search Service -> Inverted index
```

**Data Model**
- `tweets(id [Snowflake], user_id, text, created_at, ...)`.
- `timelines:{user_id}` — Redis list of tweet IDs, fan-out-on-write with the celebrity hybrid from 7.3.
- This design intentionally reuses the **fan-out and Snowflake ID patterns from 7.1–7.3** — recognizing that the same primitives solve multiple "famous" system design problems is itself a Staff-level signal.

**Deep Dive: Trending Topics**
- Every tweet is also published to a stream (Kafka). A stream-processing job (Module 14/17) maintains sliding-window counts of hashtags/terms per region.
- Top-K per window is recomputed periodically (e.g., every minute) and cached — trending topics don't need per-tweet real-time precision, just "roughly current."
- This is a clean example of **CQRS** (Module 13): the write path (posting a tweet) is decoupled from the read path (trending list), connected via an event stream.

**Bottlenecks & Scale**
- The fan-out write amplification problem (Section 7.3) is even more pronounced here — Twitter's actual history includes well-documented struggles with this exact problem ("Fail Whale" era), making it a favorite interview topic precisely because it has real, documented evolution to discuss.

**Tradeoffs**
- Timeline ordering: reverse-chronological (simple, predictable) vs. "algorithmic" ranking (requires a ranking service, more infrastructure, but improves engagement) — a real product/engineering tradeoff worth surfacing in an interview.

---

### 7.8 Google Drive (File Storage + Sync)

**Requirements**
- Functional: upload/download files, folder hierarchy, sharing/permissions, sync across devices, versioning.
- Non-functional: exabyte-scale storage, strong consistency for permissions (a revoked share must take effect promptly), efficient sync (don't re-upload unchanged files).

**High-Level Design**
```
Client -> Sync Client (chunks files, computes hashes) -> API Gateway
       -> Metadata Service (file tree, permissions) -> DB (strongly consistent)
       -> Block Storage Service -> Object Storage (deduplicated chunks)
       -> Notification Service (push file-changed events to other devices, Module 14)
```

**Data Model**
- `files(id, owner_id, parent_folder_id, name, size, current_version_id)` — tree structure; Postgres with `parent_folder_id` self-reference works for moderate depth; very large trees may need a dedicated tree-index.
- `file_versions(id, file_id, chunk_hashes[], created_at)` — each version references a list of content-addressed chunks.
- `permissions(file_id, user_id/group_id, role)` — must be **strongly consistent**: this is the one part of the system where eventual consistency would be a security bug (a user removed from a share seeing stale "still has access" state).

**Deep Dive: Chunking, Hashing, and Deduplication**
- Files are split into fixed-size chunks (e.g., 4MB); each chunk is hashed (content-addressed storage).
- On upload, the client sends chunk hashes first; the server responds with which chunks it doesn't already have (deduplication — if two users upload the same file, or you save two versions differing by one paragraph, only the changed chunks are uploaded/stored).
- This is also how efficient **sync** works: after an edit, only the changed chunks need to move, not the whole file.

**Deep Dive: Permissions Consistency**
- Permission checks happen on every file access — this read must hit a strongly consistent source (primary DB or a consistency-aware cache with short TTL + invalidation on change), unlike, say, a social media like-count which can be stale.
- This is a great interview moment to contrast with Instagram/Twitter: **not everything in a system should use the same consistency model** — the permission check and the file content delivery (which CAN be served from CDN/cache once authorized) have different requirements within the same product.

**Bottlenecks & Scale**
- Object storage (S3-like) scales near-linearly and is the natural fit for chunk storage — the metadata service (file tree + permissions) is the part that needs careful DB design (Module 06) since it's relational by nature (hierarchies, ACLs) at a scale that can still strain a single Postgres instance for the largest accounts (sharding by `owner_id`/team).

**Tradeoffs**
- Real-time collaborative editing (Google Docs-style, character-level sync) is a fundamentally different and harder problem (operational transforms / CRDTs) — out of scope for "Drive" but worth mentioning as the natural next-level question an interviewer might pivot to.

---

### 7.9 Stripe / Payments (Money Movement)

> The highest-stakes design: correctness beats availability, and "lost a write" can mean "lost money." A favorite Senior/Staff interview because it forces idempotency, exactly-once *effects*, and consistency reasoning together.

**Requirements**
- Functional: charge a card, handle async settlement, refunds, idempotent retries, webhooks to merchants, a queryable ledger.
- Non-functional: **no double charges** even under client/network retries; **no lost or phantom money movement**; strong consistency for balances; auditability (every cent traceable); PCI scope minimized.

**High-Level Design**
```
Client → API Gateway (idempotency keys, Module 04) → Payments Service
   → Idempotency store (Redis/DB: key → result)
   → Ledger (Postgres, double-entry, strongly consistent)
   → Outbox (Module 14) → events → Webhook Service → merchant endpoints (signed, retried)
   → Card Network Adapter (async authorize/capture) → state machine
```

**Data Model**
- `payments(id, idempotency_key UNIQUE, status, amount_cents, currency, created_at)` — status is a **state machine**: `requires_auth → authorized → captured → settled` (and `failed`/`refunded`).
- **Double-entry `ledger_entries(id, account_id, payment_id, direction, amount_cents, created_at)`** — every movement is two rows (debit one account, credit another) that must sum to zero. Balances are derived/aggregated, never edited in place. This is the non-negotiable correctness backbone of any money system.
- `webhook_deliveries(id, event_id, merchant_id, status, attempts, next_attempt_at)`.

**Deep Dive: Idempotency + Exactly-Once Effects**
- Every mutating call carries an **Idempotency-Key** (Module 04). The first request runs the charge and persists the result keyed by that key + a request fingerprint; retries replay the stored result — **no double charge** even if the client retries 100 times.
- The charge and the ledger entries commit in **one DB transaction**; the merchant-facing event goes through the **transactional outbox** (Module 14) so the DB and the event stream never diverge. Webhooks are at-least-once + signed + idempotent on the merchant side.

**Deep Dive: Consistency Choice**
- This is the canonical **CP over AP** system (Module 06/15): during a partition, *refuse* the operation rather than risk a double charge. Balances and ledger use strong consistency; only non-financial reads (e.g., a dashboard's "recent activity" list) may tolerate eventual consistency.
- Async settlement: the card network responds later, so the payment is a long-running **state machine** driven by callbacks + reconciliation jobs that compare your ledger against the network's settlement files daily (catching any divergence).

**Bottlenecks & Scale**
- The ledger is write-critical and relational — shard by `merchant_id`/`account_id` once a single Postgres can't hold the write volume; keep each account's entries co-located so balance aggregation stays a single-shard query.
- Webhook delivery is the high-fan-out, flaky-downstream path → queue + backoff + DLQ (Module 14).

**Tradeoffs**
- Strong consistency caps availability and throughput — accepted, because in payments a wrong answer is far worse than a slow or unavailable one. Reconciliation is the backstop that turns "we think it's correct" into "we proved it's correct."
