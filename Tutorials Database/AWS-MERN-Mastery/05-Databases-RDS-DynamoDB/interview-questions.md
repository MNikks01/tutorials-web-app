# Module 05: Databases — Interview Questions & Answers

## Q1: When would you use DynamoDB vs MongoDB vs RDS for a MERN app?

**RDS (PostgreSQL):** Use when you need ACID transactions across multiple tables, complex joins, or have relational data with referential integrity requirements (orders + line items + inventory).

**MongoDB:** Default choice for most MERN app data — user profiles, posts, comments, uploads. Excellent for documents with varying schemas, embedded subdocuments, and moderate scale. Works naturally with JavaScript objects.

**DynamoDB:** Use for high-velocity, predictable access patterns with large scale: session storage, rate limiting, leaderboards, activity feeds, event streams. Millisecond latency at any scale. Requires careful key design upfront.

A production MERN app commonly uses all three: MongoDB for domain data, DynamoDB for sessions/cache, RDS for financial records or analytics queries.

---

## Q2: What is DynamoDB single-table design and why is it recommended?

Traditional relational design: one table per entity type. In DynamoDB, multiple entities are stored in one table using composite keys.

**Why:** DynamoDB charges per table operation (read/write capacity). Accessing related data across multiple tables requires multiple network round trips. In a single table, you can fetch a post and its first 10 comments in one Query call using a prefix on the sort key.

**How:** Use generic key names (`PK`, `SK`) and encode the entity type in the value: `USER#user_123`, `POST#post_abc`. A GSI (Global Secondary Index) enables alternative access patterns.

**Prerequisite:** You must know all access patterns before designing the table. Single-table design is harder to change later than a relational schema.

---

## Q3: How do you manage RDS connection pools with PM2 cluster mode?

PM2 cluster mode spawns multiple Node.js processes. Each process has its own connection pool. Total connections = processes × pool size.

**Correct calculation:**
```
RDS db.t3.micro max connections ≈ 34
PM2 cluster workers = 4
Safe pool_max per worker = floor(34 / 4) - 2 = 6
Total connections = 4 × 6 = 24 (safe)
```

**Production recommendation:** Use RDS Proxy. It multiplexes many application connections into a small, efficient pool to RDS. Application instances can freely auto-scale without connection arithmetic.

---

## Q4: What is RDS Multi-AZ and how does failover work?

Multi-AZ creates a standby replica in a different Availability Zone. It's a high-availability feature, not a read scaling feature.

**Failover process:**
1. Primary fails (hardware, network, software)
2. RDS detects failure (~1 minute)
3. DNS record for the endpoint is updated to point to standby
4. Standby is promoted to primary
5. Your app reconnects (if connection retry is implemented)
6. Total downtime: ~1-2 minutes

**Key facts:**
- Standby is synchronously replicated (no data loss on failover)
- You do NOT read from standby — it's warm but not serving reads
- Use Read Replicas (separate endpoint) for read scaling
- pg Pool will reconnect automatically on connection error

---

## Q5: What are DynamoDB GSIs and when do you use them?

**GSI (Global Secondary Index):** A secondary index with a different partition key. Enables queries on non-primary-key attributes.

**When needed:** When you have an access pattern that the main table's PK can't satisfy. Example: main table has `PK=POST#id, SK=META`, but you need "all posts in category tech sorted by date". Solution: add a GSI with `GSI1PK=CAT#tech, GSI1SK=2024-01-15T10:00Z`.

**Cost:** GSI writes consume additional WCUs (write to GSI on every item write). GSI reads are billed separately. Each GSI also stores a copy of the projected attributes.

**Limit:** Up to 20 GSIs per table. Design your access patterns carefully to minimize GSIs.

---

## Q6: How do you do database migrations in a Node.js + PostgreSQL stack?

Managed migrations ensure your schema evolves safely across environments.

**Options:**
1. **node-pg-migrate** — SQL files + Node.js runner
2. **Flyway** — Java-based but widely used
3. **Custom script** — Write your own migration table tracker

**Key principles:**
- Migrations run in sequence and are tracked in a `schema_migrations` table
- Each migration file runs exactly once (idempotent)
- Migrations are committed to Git alongside code changes
- Run migrations before deploying new code (backward-compatible migrations)
- Destructive operations (DROP COLUMN) must be separate from additive changes

**Zero-downtime migration pattern:** Add column → deploy code that handles both old/new schema → backfill data → remove old column.

---

## Q7: How does DynamoDB TTL work? When do items actually get deleted?

TTL (Time To Live) is a number attribute containing a Unix timestamp (seconds). When the timestamp passes, DynamoDB marks the item for deletion.

**Important:** Deletion is asynchronous and can take up to 48 hours after the TTL expires. Your code must check expiry manually if you need strict expiry:

```javascript
const item = await getItem(pk, sk);
if (item && item.expiresAt < Math.floor(Date.now() / 1000)) {
  return null;  // Treat as expired even if not yet deleted
}
```

**Cost:** TTL deletes are free (don't consume WCUs). This makes TTL the cheapest way to handle expiring data like sessions, OTP codes, and temporary tokens.

---

## Q8: What is the difference between RDS and RDS Proxy?

**RDS:** Managed PostgreSQL/MySQL database. Applications connect directly. Each connection uses a dedicated thread/process in PostgreSQL.

**RDS Proxy:** A fully managed connection pool that sits between your app and RDS. It multiplexes many app connections into fewer RDS connections. It supports IAM authentication (no credentials in app code).

**Why you need it with Lambda:**
Lambda can have thousands of concurrent executions, each opening a new DB connection. Without proxy, you'd hit PostgreSQL's connection limit almost immediately. RDS Proxy queues connections and serves them from a pool.

**Cost:** ~$0.015 per vCPU-hour of the underlying RDS instance. Worth it when running more than a few EC2 instances or any Lambda functions that need RDS.
