# Module 20: Redis Deep Dive

## Introduction

Redis (Remote Dictionary Server) is an in-memory data structure store used as a database, cache, message broker, and streaming engine. It's the most popular key-value store and one of the most important tools in a backend engineer's toolkit.

## Why It Exists

Databases like PostgreSQL and MongoDB are optimized for durability — they write to disk. Redis is optimized for speed — it keeps everything in RAM. This makes it 10-100x faster for operations where durability can be relaxed or handled differently.

## Internal Architecture

```mermaid
graph TD
    subgraph "Redis Server"
        EL[Single-Threaded Event Loop]
        EL --> CMD[Command Processor]
        CMD --> DS[Data Structures in RAM]
        
        DS --> Strings[Strings]
        DS --> Lists[Linked Lists / Ziplists]
        DS --> Sets[Hash Tables]
        DS --> SortedSets[Skip Lists + Hash Tables]
        DS --> Hashes[Hash Tables / Ziplists]
        DS --> Streams[Radix Tree + Listpacks]
    end
    
    subgraph "Persistence"
        DS -->|Snapshot| RDB[RDB File]
        EL -->|Append every write| AOF[AOF File]
    end
    
    subgraph "I/O Threads (Redis 6+)"
        IO1[I/O Thread 1 - Read/Write]
        IO2[I/O Thread 2 - Read/Write]
    end
    
    Client1[Client 1] --> IO1
    Client2[Client 2] --> IO2
    IO1 --> EL
    IO2 --> EL
```

**Key architectural decisions:**
- **Single-threaded command execution**: No locks, no race conditions, every command is atomic
- **Multi-threaded I/O** (Redis 6+): Network reads/writes are parallelized, but command execution stays single-threaded
- **Everything in memory**: Data structures are native C implementations, not serialized
- **Event-driven**: Uses epoll/kqueue for non-blocking I/O

### Data Types and Internal Encodings

| Type | Small Encoding | Large Encoding | When |
|------|---------------|----------------|------|
| String | int / embstr | SDS (Simple Dynamic String) | > 44 bytes |
| List | listpack | quicklist (linked list of listpacks) | > 128 elements or > 64 bytes per element |
| Set | listpack | hashtable | > 128 elements or > 64 bytes per element |
| Sorted Set | listpack | skiplist + hashtable | > 128 elements or > 64 bytes per element |
| Hash | listpack | hashtable | > 128 fields or > 64 bytes per field |

## Core Concepts

### Strings

```javascript
const Redis = require('ioredis');
const redis = new Redis();

// Basic set/get
await redis.set('user:1:name', 'Nikhil');
const name = await redis.get('user:1:name');

// Set with TTL
await redis.setex('session:abc', 3600, JSON.stringify({ userId: 1 })); // 1 hour

// Atomic increment
await redis.incr('page:home:views');           // +1
await redis.incrby('user:1:points', 50);       // +50
await redis.incrbyfloat('product:1:rating', 0.1);

// Set only if not exists (for distributed locks)
const acquired = await redis.set('lock:order:123', 'worker-1', 'EX', 30, 'NX');
// Returns 'OK' if lock acquired, null if already locked

// Multiple keys
await redis.mset('key1', 'val1', 'key2', 'val2', 'key3', 'val3');
const [v1, v2, v3] = await redis.mget('key1', 'key2', 'key3');

// Bit operations (for feature flags, user activity tracking)
await redis.setbit('user:1:features', 0, 1);  // Enable feature 0
await redis.setbit('user:1:features', 1, 0);  // Disable feature 1
const hasFeature = await redis.getbit('user:1:features', 0);
```

### Lists

```javascript
// Queue pattern (FIFO)
await redis.rpush('queue:emails', JSON.stringify({ to: 'n@x.com', subject: 'Hello' }));
const job = await redis.lpop('queue:emails');  // dequeue from front

// Blocking pop (worker waits for new items)
const [queue, job] = await redis.blpop('queue:emails', 30); // wait up to 30s

// Recent items (keep last 100)
await redis.lpush('user:1:notifications', JSON.stringify(notification));
await redis.ltrim('user:1:notifications', 0, 99);  // keep only 100

// Get range
const recent = await redis.lrange('user:1:notifications', 0, 9); // first 10
```

### Sets

```javascript
// Unique items
await redis.sadd('product:1:tags', 'electronics', 'laptop', 'computer');
await redis.sismember('product:1:tags', 'laptop'); // true

// Set operations
await redis.sadd('user:1:friends', 'user:2', 'user:3', 'user:4');
await redis.sadd('user:2:friends', 'user:1', 'user:3', 'user:5');

// Mutual friends
const mutual = await redis.sinter('user:1:friends', 'user:2:friends');
// ['user:3']

// Unique visitors today
await redis.sadd('visitors:2024-01-15', 'user:1', 'user:2', 'user:3');
const uniqueVisitors = await redis.scard('visitors:2024-01-15'); // 3
```

### Sorted Sets

```javascript
// Leaderboard
await redis.zadd('leaderboard:game1', 1500, 'player:alice');
await redis.zadd('leaderboard:game1', 2300, 'player:bob');
await redis.zadd('leaderboard:game1', 1800, 'player:charlie');

// Top 10 players
const top10 = await redis.zrevrange('leaderboard:game1', 0, 9, 'WITHSCORES');
// ['player:bob', '2300', 'player:charlie', '1800', 'player:alice', '1500']

// Player rank
const rank = await redis.zrevrank('leaderboard:game1', 'player:alice'); // 2 (0-indexed)

// Score range
const midTier = await redis.zrangebyscore('leaderboard:game1', 1000, 2000);
```

### Hashes

```javascript
// User profile as hash (more memory-efficient than JSON string)
await redis.hset('user:1', {
  name: 'Nikhil',
  email: 'n@x.com',
  role: 'admin',
  loginCount: '42'
});

const user = await redis.hgetall('user:1');
// { name: 'Nikhil', email: 'n@x.com', role: 'admin', loginCount: '42' }

// Atomic increment on hash field
await redis.hincrby('user:1', 'loginCount', 1);

// Get specific fields
const [name, email] = await redis.hmget('user:1', 'name', 'email');
```

### Persistence

```mermaid
graph TD
    subgraph "RDB (Point-in-Time Snapshots)"
        RDB1[Fork child process]
        RDB1 --> RDB2[Child writes dataset to temp file]
        RDB2 --> RDB3[Rename to dump.rdb]
    end
    
    subgraph "AOF (Append-Only File)"
        AOF1[Every write command] --> AOF2[Append to AOF buffer]
        AOF2 --> AOF3[fsync per policy]
    end
```

```ini
# redis.conf

# RDB: save after N changes in M seconds
save 900 1    # save after 900s if at least 1 change
save 300 10   # save after 300s if at least 10 changes
save 60 10000 # save after 60s if at least 10000 changes

# AOF
appendonly yes
appendfsync everysec  # fsync every second (good balance)
# Options: always (safest, slowest), everysec (recommended), no (OS decides)

# AOF rewrite: compact the AOF file when it doubles in size
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
```

**Trade-offs:**
- **RDB only**: Fastest recovery, but lose data since last snapshot (up to minutes)
- **AOF only**: At most 1 second of data loss, but larger files and slower restart
- **RDB + AOF**: Best of both — use AOF for recovery, RDB for backups

### Pipelining

```javascript
// Without pipelining: 100 network round trips
for (let i = 0; i < 100; i++) {
  await redis.set(`key:${i}`, `value:${i}`);
}
// ~100 x 0.5ms = 50ms

// With pipelining: 1 network round trip
const pipeline = redis.pipeline();
for (let i = 0; i < 100; i++) {
  pipeline.set(`key:${i}`, `value:${i}`);
}
await pipeline.exec();
// ~1ms total
```

### Transactions (MULTI/EXEC)

```javascript
// Atomic multi-command execution
const result = await redis.multi()
  .get('account:1:balance')
  .decrby('account:1:balance', 100)
  .incrby('account:2:balance', 100)
  .exec();
// All commands execute atomically (no other client can interleave)
```

### Lua Scripting

```javascript
// Atomic operations that can't be expressed with MULTI
const script = `
  local current = redis.call('GET', KEYS[1])
  if current and tonumber(current) >= tonumber(ARGV[1]) then
    redis.call('DECRBY', KEYS[1], ARGV[1])
    return 1
  else
    return 0
  end
`;

// Atomic "debit if sufficient balance"
const success = await redis.eval(script, 1, 'account:1:balance', '100');
```

## Production Use Cases

### Session Store (Express.js)

```javascript
const session = require('express-session');
const RedisStore = require('connect-redis').default;

app.use(session({
  store: new RedisStore({ client: redis }),
  secret: 'your-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 86400000 } // 24 hours
}));
```

### Rate Limiter

```javascript
async function rateLimit(userId, limit = 100, windowSec = 60) {
  const key = `rate_limit:${userId}`;
  const current = await redis.incr(key);
  if (current === 1) {
    await redis.expire(key, windowSec);
  }
  return current <= limit;
}
```

## Common Mistakes

1. **Using Redis as primary database** — it's primarily a cache/auxiliary store
2. **Not setting maxmemory** — Redis will use all available RAM
3. **Storing large objects** — keep values under 1MB; use hashes for structured data
4. **Not using pipelining** — 100 individual commands = 100 round trips
5. **KEYS command in production** — blocks the server; use SCAN instead

## Best Practices

1. Set `maxmemory` and a `maxmemory-policy` (allkeys-lru for caching)
2. Use pipelining for bulk operations
3. Prefer hashes over serialized JSON for structured data
4. Always set TTL on cache keys
5. Use Lua scripts for atomic multi-step operations
6. Monitor with `redis-cli INFO` and `SLOWLOG`
7. Use `SCAN` instead of `KEYS` for iteration

## Interview Questions

1. **Q: Why is Redis single-threaded and how can it still be fast?**
   A: Redis is single-threaded for command execution, which eliminates locks, context switching, and race conditions. It's fast because everything is in memory (~100ns access vs ~10ms for disk), it uses efficient C data structures, and the event loop handles thousands of connections without threads. Redis 6+ adds I/O threads for network read/write while keeping command execution single-threaded.

2. **Q: Explain Redis persistence options.**
   A: RDB creates point-in-time snapshots by forking a child process. Fast recovery but potential data loss between snapshots. AOF logs every write command and replays on restart. At most 1 second of data loss with `appendfsync everysec`. Use both: AOF for crash recovery (minimal data loss), RDB for backups and disaster recovery.

## Summary

Redis is the Swiss Army knife of backend infrastructure — caching, sessions, rate limiting, leaderboards, queues, pub/sub, and more. Its power comes from in-memory operation, rich data types, atomic commands, and the single-threaded execution model that makes concurrency trivial. Understanding Redis internals and data types lets you use it for patterns that would otherwise require complex application code.
