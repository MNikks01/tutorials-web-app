# Module 21: Redis Caching Patterns

## Introduction

Caching is the most common use of Redis. A well-implemented cache layer reduces database load by 80-95%, cuts response times from milliseconds to microseconds, and lets your backend handle 10x more traffic on the same hardware.

## Why It Exists

Your PostgreSQL or MongoDB database handles every query by reading from disk (or buffer pool). When thousands of users request the same product page, the same query runs thousands of times. Caching stores the result once and serves it from memory for subsequent requests.

## Core Concepts

### Caching Strategies

```mermaid
graph TD
    subgraph "Cache-Aside (Lazy Loading)"
        A1[Request] --> A2{Cache hit?}
        A2 -->|Yes| A3[Return cached data]
        A2 -->|No| A4[Query database]
        A4 --> A5[Store in cache]
        A5 --> A3
    end
```

#### 1. Cache-Aside (Most Common)

```javascript
async function getUser(userId) {
  const cacheKey = `user:${userId}`;
  
  // Check cache first
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);
  
  // Cache miss — query database
  const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
  
  // Store in cache with TTL
  await redis.setex(cacheKey, 3600, JSON.stringify(user));
  
  return user;
}

// Invalidate on update
async function updateUser(userId, data) {
  await db.query('UPDATE users SET name = $1 WHERE id = $2', [data.name, userId]);
  await redis.del(`user:${userId}`); // Invalidate cache
}
```

#### 2. Write-Through

```javascript
async function updateProduct(productId, data) {
  // Write to database
  const product = await db.query(
    'UPDATE products SET price = $1 WHERE id = $2 RETURNING *',
    [data.price, productId]
  );
  
  // Write to cache simultaneously
  await redis.setex(`product:${productId}`, 3600, JSON.stringify(product));
  
  return product;
}
```

#### 3. Write-Behind (Write-Back)

```javascript
// Write to cache immediately, batch write to database
async function recordPageView(pageId) {
  await redis.incr(`pageviews:${pageId}`);
  // A background job flushes to database every minute
}

// Background flush job
async function flushPageViews() {
  const keys = await redis.keys('pageviews:*'); // Use SCAN in production
  for (const key of keys) {
    const count = await redis.getdel(key);
    const pageId = key.split(':')[1];
    await db.query(
      'UPDATE pages SET views = views + $1 WHERE id = $2',
      [count, pageId]
    );
  }
}
```

### Cache Invalidation Patterns

| Strategy | How | Pros | Cons |
|----------|-----|------|------|
| **TTL-based** | Set expiry on cache key | Simple, automatic | Stale data during TTL window |
| **Event-based** | Delete cache on write | Always fresh | Complex, must never miss a write |
| **Version-based** | Include version in cache key | Immutable keys | More storage |
| **Tag-based** | Tag related keys, invalidate by tag | Group invalidation | Requires tracking |

### Common Caching Problems

#### Cache Stampede / Thundering Herd

When a popular key expires, hundreds of requests simultaneously hit the database:

```javascript
// Solution: Locking
async function getUserWithLock(userId) {
  const cacheKey = `user:${userId}`;
  const cached = await redis.get(cacheKey);
  if (cached) return JSON.parse(cached);
  
  // Try to acquire lock
  const lockKey = `lock:${cacheKey}`;
  const acquired = await redis.set(lockKey, '1', 'EX', 10, 'NX');
  
  if (acquired) {
    // Got the lock — fetch from DB and populate cache
    const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
    await redis.setex(cacheKey, 3600, JSON.stringify(user));
    await redis.del(lockKey);
    return user;
  } else {
    // Another process is fetching — wait and retry
    await new Promise(resolve => setTimeout(resolve, 100));
    return getUserWithLock(userId);
  }
}
```

#### Cache Penetration

Queries for data that doesn't exist bypass the cache every time:

```javascript
// Solution: Cache null results
async function getUser(userId) {
  const cached = await redis.get(`user:${userId}`);
  if (cached === 'NULL') return null;  // Cached "not found"
  if (cached) return JSON.parse(cached);
  
  const user = await db.query('SELECT * FROM users WHERE id = $1', [userId]);
  if (!user) {
    await redis.setex(`user:${userId}`, 300, 'NULL'); // Cache "not found" for 5 min
    return null;
  }
  
  await redis.setex(`user:${userId}`, 3600, JSON.stringify(user));
  return user;
}
```

### Eviction Policies

```ini
# redis.conf
maxmemory 2gb
maxmemory-policy allkeys-lru
```

| Policy | Behavior | Use Case |
|--------|----------|----------|
| `noeviction` | Return error when full | When data loss is unacceptable |
| `allkeys-lru` | Evict least recently used | General caching |
| `allkeys-lfu` | Evict least frequently used | Better for power-law access patterns |
| `volatile-lru` | LRU among keys with TTL | Mix of cache and persistent data |
| `volatile-ttl` | Evict keys with shortest TTL | Time-sensitive cache |

### Multi-Level Caching

```mermaid
graph LR
    App[Application] --> L1[L1: In-Process Cache - Map/LRU]
    L1 -->|Miss| L2[L2: Redis]
    L2 -->|Miss| L3[L3: Database]
```

```javascript
const LRU = require('lru-cache');
const localCache = new LRU({ max: 1000, ttl: 60000 }); // 60s local cache

async function getProduct(id) {
  // L1: In-process cache
  let product = localCache.get(`product:${id}`);
  if (product) return product;
  
  // L2: Redis
  const cached = await redis.get(`product:${id}`);
  if (cached) {
    product = JSON.parse(cached);
    localCache.set(`product:${id}`, product);
    return product;
  }
  
  // L3: Database
  product = await db.query('SELECT * FROM products WHERE id = $1', [id]);
  localCache.set(`product:${id}`, product);
  await redis.setex(`product:${id}`, 3600, JSON.stringify(product));
  return product;
}
```

## Production Use Cases

### API Response Caching

```javascript
function cacheMiddleware(keyFn, ttl = 300) {
  return async (req, res, next) => {
    const key = `api:${keyFn(req)}`;
    const cached = await redis.get(key);
    if (cached) {
      return res.json(JSON.parse(cached));
    }
    // Override res.json to cache the response
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      redis.setex(key, ttl, JSON.stringify(body));
      return originalJson(body);
    };
    next();
  };
}

app.get('/api/products', cacheMiddleware(req => `products:${req.query.page}`, 60), getProducts);
```

## Common Mistakes

1. **Caching everything** — only cache data that's read frequently and expensive to compute
2. **No TTL** — cached data becomes stale forever
3. **Inconsistent invalidation** — updating the database but forgetting to invalidate the cache
4. **Cache key collisions** — vague keys like `"user"` instead of `"user:123:profile"`
5. **Over-caching small tables** — a 100-row lookup table in PostgreSQL is already in the buffer pool

## Best Practices

1. Use cache-aside for most use cases
2. Always set TTL — even long ones (24h) as a safety net
3. Use consistent key naming: `entity:id:attribute`
4. Handle cache stampedes with locking or stale-while-revalidate
5. Cache null results to prevent cache penetration
6. Monitor cache hit rate — aim for > 90%
7. Use `allkeys-lfu` eviction for production caching workloads

## Interview Questions

1. **Q: Explain the cache-aside pattern.**
   A: Application checks the cache first. On cache hit, return cached data. On cache miss, query the database, store the result in cache with a TTL, and return it. On data update, invalidate (delete) the cache key so the next read fetches fresh data. It's simple, resilient (cache failure just means more DB queries), and the most widely used pattern.

2. **Q: How do you handle cache invalidation in a distributed system?**
   A: TTL-based expiration as a baseline. Event-driven invalidation for critical data — publish cache invalidation events on data changes. For multi-service architectures, use a message queue (Redis Pub/Sub or Kafka) to broadcast invalidation events. For multi-level caches, invalidate all levels. The hardest case is when cache and database updates aren't atomic — use write-through or delay invalidation.

## Summary

Caching is the highest-leverage optimization in backend engineering. Redis makes it trivial to implement, but the patterns — cache-aside, write-through, stampede protection, null caching, eviction policies — are what make a cache reliable and effective in production.
