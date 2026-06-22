# Module 09 — Caching

> Caching is the highest-leverage optimization in read-heavy systems and the source of some of the nastiest production incidents (stampedes, stale data, mass eviction). This module covers patterns, invalidation, and the failure modes — stampede, thundering herd, hot key — with mitigations and code. Cross-references: Module 04 (rate limiting), Module 06 (DB), Module 16 (feed caching), Module 18 (cache-hit-ratio monitoring).

---

## 1. Theory

### 1.1 Definition

A **cache** is a fast, usually in-memory store holding a copy of data that is expensive to compute or fetch, so subsequent reads avoid the expensive path. Caching trades **freshness** and **memory** for **latency** and **load reduction**. The entire discipline is managing that trade deliberately — because, as the saying goes, the two hard problems in CS are cache invalidation and naming things.

### 1.2 Where Caches Live (the layers)

```
Client cache (browser) → CDN/edge → API/gateway cache → application in-process cache
→ distributed cache (Redis/Memcached) → database buffer pool → disk
```

Each layer closer to the user is faster and cheaper to hit but harder to invalidate. The art is choosing *which* layer for *which* data based on read frequency, tolerance for staleness, and invalidation needs.

### 1.3 Caching Patterns

- **Cache-aside (lazy loading):** app checks cache; on miss, reads DB and populates cache. Most common; cache failures degrade to DB reads (graceful). The app owns consistency.
- **Read-through:** the cache library fetches from DB on miss transparently. Simpler app code; couples you to a cache that understands your store.
- **Write-through:** writes go to cache and DB synchronously. Cache always consistent with the last write; adds write latency.
- **Write-behind (write-back):** writes hit cache, flush to DB asynchronously. Lowest write latency; risks data loss if the cache dies before flush. Reserve for tolerant data.

### 1.4 Eviction & Expiry

- **TTL** bounds staleness and frees memory. **Always set a TTL** unless you have explicit invalidation — unbounded caches become memory leaks (Module 19).
- **Eviction policies:** LRU (default for most), LFU, allkeys-lru vs volatile-lru in Redis. Choose based on access skew.

---

## 2. Visual Explanations

### 2.1 Cache-Aside Flow

```
read(key):
  v = cache.get(key)
  if v != null: return v                  ← HIT (fast path)
  v = db.query(key)                        ← MISS
  cache.set(key, v, ttl)
  return v

write(key, val):
  db.update(key, val)
  cache.delete(key)   ← invalidate (delete, don't update — avoids race with concurrent reads)
```

### 2.2 The Three Killer Failure Modes

```
CACHE STAMPEDE / THUNDERING HERD
  A hot key's TTL expires → 10,000 concurrent requests all MISS at once →
  10,000 identical DB queries hammer the DB → DB falls over → cascade.
  Fix: single-flight lock, early/probabilistic refresh, stale-while-revalidate.

HOT KEY
  One key (a celebrity's profile) gets disproportionate traffic → one Redis
  shard saturates while others idle.
  Fix: client-side/local cache for that key, key replication/fan-out, request coalescing.

CACHE PENETRATION
  Requests for keys that DON'T exist bypass the cache and hit the DB every time
  (e.g., attacker queries random user IDs).
  Fix: cache the "not found" result (short TTL) or a Bloom filter of existing keys.
```

### 2.3 Stale-While-Revalidate Timeline

```
t0  set value, ttl=60s, stale_ttl=+30s
t60 value "expires" → serve STALE value immediately, trigger ONE async refresh
t60.2 refresh completes → fresh value cached
   Readers never block on a miss; DB sees ONE refresh, not a stampede.
```

---

## 3. Code Examples

### 3.1 Beginner — Cache-Aside With Redis

```typescript
import Redis from "ioredis";
const redis = new Redis(process.env.REDIS_URL!);

async function getUser(id: string) {
  const key = `user:${id}`;
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);          // HIT

  const user = await db.users.findById(id);        // MISS → source of truth
  if (user) await redis.set(key, JSON.stringify(user), "EX", 300); // 5-min TTL
  return user;
}

// Invalidate on write — DELETE rather than SET, so a concurrent reader can't
// repopulate a stale value mid-update (classic cache/DB race).
async function updateUser(id: string, patch: object) {
  const user = await db.users.update(id, patch);
  await redis.del(`user:${id}`);
  return user;
}
```

### 3.2 Intermediate — Stampede Protection With a Single-Flight Lock

```typescript
import Redis from "ioredis";
import { randomUUID } from "crypto";
const redis = new Redis(process.env.REDIS_URL!);

// On a miss, only ONE caller computes the value; others briefly wait and re-read.
// Prevents 10k concurrent misses from becoming 10k DB queries (thundering herd).
async function getWithSingleFlight<T>(key: string, ttl: number, compute: () => Promise<T>): Promise<T> {
  const cached = await redis.get(key);
  if (cached) return JSON.parse(cached);

  const lockKey = `lock:${key}`;
  const token = randomUUID();
  const gotLock = await redis.set(lockKey, token, "PX", 5000, "NX");

  if (!gotLock) {
    // Someone else is computing it — wait briefly and read the freshly-set value.
    await new Promise((r) => setTimeout(r, 50));
    const v = await redis.get(key);
    if (v) return JSON.parse(v);
    return compute(); // last resort if still not ready
  }

  try {
    const value = await compute();
    await redis.set(key, JSON.stringify(value), "EX", ttl);
    return value;
  } finally {
    // Release only our own lock (compare-and-delete) — see Module 15 distributed locks.
    await redis.eval(
      `if redis.call("get",KEYS[1])==ARGV[1] then return redis.call("del",KEYS[1]) else return 0 end`,
      1, lockKey, token
    );
  }
}
```

### 3.3 Advanced — Probabilistic Early Expiration (XFetch) + Penetration Defense

```typescript
// XFetch: refresh a hot key slightly BEFORE its TTL, probabilistically, so the
// refresh is spread across requests/time instead of a synchronized cliff at expiry.
async function getWithEarlyRefresh<T>(key: string, ttl: number, compute: () => Promise<T>): Promise<T> {
  const raw = await redis.get(key);
  if (raw) {
    const { value, expiresAt, delta } = JSON.parse(raw);
    const now = Date.now();
    // Probability of early refresh rises as we approach expiry (beta ~1).
    const shouldRefresh = now - delta * Math.log(Math.random()) >= expiresAt;
    if (!shouldRefresh) return value;
  }
  const start = Date.now();
  const value = await compute();
  const delta = Date.now() - start; // how long compute took — drives the refresh window
  await redis.set(key, JSON.stringify({ value, expiresAt: Date.now() + ttl * 1000, delta }), "EX", ttl + 10);
  return value;
}

// Cache penetration defense: cache negative lookups with a short TTL so repeated
// queries for nonexistent keys don't hit the DB every time.
async function getOrNegativeCache(id: string) {
  const key = `user:${id}`;
  const cached = await redis.get(key);
  if (cached === "__MISS__") return null;          // known-absent, served from cache
  if (cached) return JSON.parse(cached);
  const user = await db.users.findById(id);
  await redis.set(key, user ? JSON.stringify(user) : "__MISS__", "EX", user ? 300 : 30);
  return user;
}
```

### 3.4 Production — Hot-Key Mitigation With a Local L1 Cache

```typescript
// Two-tier cache: tiny in-process L1 (per instance) in front of Redis L2.
// A hot key (celebrity profile) is served from local memory on most instances,
// so a single Redis shard isn't saturated by one viral key.
import { LRUCache } from "lru-cache";
const l1 = new LRUCache<string, any>({ max: 10_000, ttl: 1_000 }); // 1s local TTL — bounds staleness

async function getHot(key: string, compute: () => Promise<any>) {
  const local = l1.get(key);
  if (local !== undefined) return local;            // L1 HIT — no network at all

  const fromRedis = await redis.get(key);           // L2
  if (fromRedis) { const v = JSON.parse(fromRedis); l1.set(key, v); return v; }

  const value = await getWithSingleFlight(key, 300, compute); // L3 (DB) with stampede guard
  l1.set(key, value);
  return value;
}
// Tradeoff: 1s local TTL means up to 1s of cross-instance staleness for that key —
// acceptable for profiles/feeds, NOT for balances/permissions (Module 06/11).
```

---

## 4. Production Notes (the five angles)

### Performance
- The metric that matters is **cache hit ratio** — track it per cache (Module 18). A drop signals a bad TTL, a deploy that changed keys, or a stampede.
- Redis is single-threaded per shard: **pipeline** batched commands and avoid `O(n)` commands (`KEYS *`, large `SMEMBERS`) on the hot path.

### Reliability
- **Define behavior when the cache is down.** Cache-aside degrades to DB reads (good) — but make sure the DB can survive 100% miss traffic, or a Redis outage cascades into a DB outage. Consider a circuit breaker + load shedding (Module 14/17) when miss rate spikes.
- **Invalidate by deleting, not updating** — and accept that distributed cache invalidation is eventually consistent; bound staleness with TTLs as a backstop.

### Security
- Don't cache another user's data under a shared key (cache key must include the authorization scope). Cache-poisoning and key-collision bugs leak data across tenants.

### Cost
- Caching is cheaper than scaling the database, but a large Redis cluster is not free — size it to the working set, use eviction, and tier (hot in Redis, warm in DB). Caching the wrong (low-reuse) data wastes memory for no hit-ratio gain.

### Monitoring
- Track: hit ratio, evictions/sec, memory usage, p99 GET latency, and stampede indicators (DB QPS spikes correlated with key expiry).

---

## 5. Interview Questions

**Junior**
1. What is cache-aside, and what happens on a cache miss?
2. Why set a TTL on cached data?
3. Why delete (not update) a cache entry on a write?

**Mid-Level**
4. Explain write-through vs write-behind and a use case for each.
5. What is a cache stampede / thundering herd, and how do you prevent it?
6. How would you design a cache key for per-user data to avoid leaking across users?

**Senior**
7. Design the caching strategy for a product-catalog page read 10,000× more than written. Cover layers, TTLs, invalidation, and the cache-down failure mode.
8. A single celebrity key is saturating one Redis shard. How do you mitigate the hot-key problem?
9. How do you keep a cache and database consistent? What staleness guarantees can you actually offer?

**Staff**
10. Design a multi-region caching strategy where invalidations must propagate across regions. What consistency do you promise, and how do you bound staleness?
11. A Redis outage took down the database via a miss storm. Design the system so a cache outage degrades gracefully instead of cascading.
12. Establish org-wide caching standards (key naming, TTL policy, tenancy isolation, monitoring) for 30 teams.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| No TTL on cached entries | "We'll invalidate manually" | Stale data forever; unbounded memory growth | Always set a TTL as a backstop |
| Updating cache on write (vs deleting) | Seems more efficient | Race: concurrent read repopulates stale value | Delete-on-write; lazy repopulate |
| No stampede protection on hot keys | Works fine until a key goes viral | Synchronized expiry → DB meltdown | Single-flight lock / early refresh / stale-while-revalidate |
| Cache key omits auth scope | Convenience | Cross-tenant/cross-user data leak | Include tenant/user/role in the key |
| DB can't survive cache-down | Cache treated as always-up | Redis blip → DB outage cascade | Capacity-plan for misses; circuit breaker + load shedding |
| Caching low-reuse data | "Cache everything" | Memory wasted, no hit-ratio gain | Cache by measured access frequency |
| `KEYS *` / O(n) commands in prod | Habit from dev | Blocks single-threaded Redis, latency spike | `SCAN`; avoid big blocking commands |
| No negative caching | Only happy path considered | Penetration: nonexistent-key queries hit DB every time | Cache misses briefly / Bloom filter |
