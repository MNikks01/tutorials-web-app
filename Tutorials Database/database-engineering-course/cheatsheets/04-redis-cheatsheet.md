# Redis Cheatsheet

## Data Types & Commands
```bash
# Strings
SET key "value"
SET key "value" EX 3600        # with TTL (seconds)
GET key
INCR counter
INCRBY counter 5
MSET k1 "v1" k2 "v2"
MGET k1 k2

# Lists
LPUSH queue "item1"
RPUSH queue "item2"
LPOP queue
RPOP queue
LRANGE queue 0 -1              # all items
LLEN queue

# Sets
SADD tags "javascript" "node"
SMEMBERS tags
SISMEMBER tags "node"          # 1 or 0
SINTER set1 set2              # intersection
SUNION set1 set2              # union

# Sorted Sets
ZADD leaderboard 100 "alice"
ZADD leaderboard 200 "bob"
ZRANGE leaderboard 0 -1 WITHSCORES      # ascending
ZREVRANGE leaderboard 0 9 WITHSCORES    # top 10
ZRANK leaderboard "alice"               # rank
ZINCRBY leaderboard 50 "alice"          # increment score

# Hashes
HSET user:1 name "Alice" email "alice@example.com"
HGET user:1 name
HGETALL user:1
HINCRBY user:1 loginCount 1

# Expiry
EXPIRE key 3600    # set TTL
TTL key            # check TTL
PERSIST key        # remove TTL
```

## Caching Patterns (Node.js)
```javascript
const Redis = require('ioredis');
const redis = new Redis();

// Cache-aside
async function getUser(id) {
  const cached = await redis.get(`user:${id}`);
  if (cached) return JSON.parse(cached);
  
  const user = await db.query('SELECT * FROM users WHERE id = $1', [id]);
  await redis.setex(`user:${id}`, 3600, JSON.stringify(user));
  return user;
}

// Invalidate on write
async function updateUser(id, data) {
  await db.query('UPDATE users SET name = $1 WHERE id = $2', [data.name, id]);
  await redis.del(`user:${id}`);
}
```

## Key Design
```
user:{id}           → hash (user data)
session:{token}     → string (JSON)
cache:api:{hash}    → string (API response)
rate:{ip}:{window}  → counter
queue:{name}        → list
leaderboard:{game}  → sorted set
```

## Diagnostics
```bash
INFO memory          # memory usage
INFO stats           # ops/sec, hit rate
INFO clients         # connected clients
SLOWLOG GET 10       # slow commands
DBSIZE               # total keys
MONITOR              # real-time command log (debug only!)
```
