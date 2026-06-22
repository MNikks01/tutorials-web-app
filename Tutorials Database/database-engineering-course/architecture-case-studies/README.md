# Architecture Case Studies

8 real-world database architecture case studies showing how companies solve data challenges at scale.

---

## Case Study 1: Netflix — Streaming Platform at Scale

### Challenge
200M+ subscribers, billions of events per day, global availability across 190+ countries.

### Database Architecture

```mermaid
graph TD
    subgraph "Data Layer"
        Cassandra["Apache Cassandra
        - Viewing history
        - User preferences
        - Bookmarks
        (AP: always available)"]
        
        MySQL["MySQL (Vitess)
        - Billing
        - Account management
        - Subscriptions
        (CP: ACID for money)"]
        
        EVCache["EVCache (Memcached)
        - Session data
        - API responses
        - Homepage personalization
        (Sub-ms reads)"]
        
        ES["Elasticsearch
        - Content search
        - Logging (ELK)
        - Analytics queries"]
        
        Kafka["Apache Kafka
        - Event streaming
        - Real-time analytics
        - Inter-service communication
        (Trillions of events/day)"]
    end
```

### Key Decisions
1. **Cassandra over relational for user data** — availability trumps consistency for viewing history. A stale bookmark is better than an error page.
2. **MySQL for billing** — financial transactions require ACID. No eventual consistency for charging credit cards.
3. **EVCache everywhere** — caching layer handles most reads. Database only handles cache misses.
4. **Kafka as the nervous system** — every user action becomes an event. Services consume events asynchronously.

### Lessons
- Match database to the consistency requirement of each use case
- Cache aggressively (EVCache handles billions of requests/day)
- Event-driven architecture decouples services from databases
- Multi-region active-active requires AP databases (Cassandra)

---

## Case Study 2: Uber — Real-Time Location and Matching

### Challenge
Match riders with drivers in real-time, handle millions of concurrent trips, process payments reliably.

### Database Architecture

```mermaid
graph TD
    subgraph "Core Services"
        Schemaless["Schemaless (MySQL-based)
        - Trip data
        - User profiles
        - Sharded by city"]
        
        Redis_Geo["Redis
        - Driver locations (Geo)
        - Surge pricing cache
        - Rate limiting"]
        
        PG["PostgreSQL
        - Payments
        - Financial ledger
        (Strong consistency)"]
        
        Cassandra["Cassandra
        - Driver/rider activity log
        - Telemetry
        (Write-heavy, append-only)"]
        
        Kafka["Kafka
        - Trip state changes
        - Location updates
        - Pricing events"]
    end
```

### Key Decisions
1. **Redis for real-time location** — GEOADD/GEOSEARCH for finding nearby drivers in <10ms. TTL expires stale locations.
2. **Sharding by city** — trips in NYC don't need to query trips in London. Natural partition boundary.
3. **PostgreSQL for payments** — double-entry bookkeeping requires ACID. Every penny must be accounted for.
4. **Schemaless** — Uber's custom storage on MySQL for flexible schema evolution without migrations.

### Lessons
- Geospatial queries need specialized data structures (Redis Geo, PostGIS)
- Shard by natural boundaries (geography, tenant)
- Financial data is always the last thing you compromise on consistency

---

## Case Study 3: Slack — Real-Time Messaging

### Challenge
Millions of concurrent users, billions of messages, real-time delivery, full-text search across years of history.

### Database Architecture

```mermaid
graph TD
    subgraph "Data Layer"
        MySQL["MySQL (Vitess)
        - Messages
        - Channels
        - Users
        - Sharded per workspace"]
        
        Redis_rt["Redis
        - Online presence
        - Typing indicators
        - WebSocket sessions
        - Channel membership cache"]
        
        ES["Elasticsearch
        - Message search
        - File search
        - Indexed by workspace"]
        
        Memcached["Memcached
        - Channel info cache
        - User profile cache
        - Permission cache"]
    end
```

### Key Decisions
1. **MySQL sharded by workspace** — each workspace (company) is independent. Vitess manages sharding.
2. **Redis for ephemeral state** — presence, typing indicators don't need durability. TTL handles cleanup.
3. **Elasticsearch for search** — messages synced to ES for full-text search. Sharded per workspace.
4. **Aggressive caching** — channel metadata, user profiles, permissions cached in Memcached.

### Lessons
- Workspace/tenant-based sharding provides natural isolation
- Ephemeral data (presence, typing) belongs in Redis, not the primary database
- Search is a separate concern from storage — sync to a search engine
- Cache the permission/authorization layer aggressively

---

## Case Study 4: Stripe — Financial Infrastructure

### Challenge
Process billions of dollars in payments. Zero data loss. Strong audit trail. PCI-DSS compliance.

### Database Architecture
- **PostgreSQL** — primary datastore for all financial data (charges, transfers, payouts)
- **Sharded by merchant** — each merchant's data on specific shards
- **Strong consistency** — synchronous replication, serializable isolation for critical paths
- **Audit logging** — every data access and modification logged
- **Encryption** — column-level encryption for sensitive fields (card numbers, bank accounts)
- **PCI-DSS** — separate network segment for cardholder data

### Key Decisions
1. **PostgreSQL over NoSQL** — financial correctness requires ACID. JOINs needed for reconciliation.
2. **Custom sharding** — application-level sharding (not Citus) for full control over data placement.
3. **Idempotency keys** — every API request has an idempotency key to prevent duplicate charges.
4. **Event sourcing for ledger** — append-only event log for complete audit trail.

### Lessons
- Financial systems demand the strongest consistency guarantees
- Idempotency is crucial for payment processing
- Audit everything — regulatory compliance requires it
- Encryption at every layer (in transit, at rest, column-level)

---

## Case Study 5: Instagram — Photo Sharing at Scale

### Challenge
2B+ monthly users, billions of photos, real-time feed, explore/discovery.

### Database Architecture
- **PostgreSQL** — user data, relationships, photo metadata (sharded by user ID)
- **Cassandra** — feed storage, activity logs (write-heavy, eventually consistent)
- **Redis** — feed cache, counters (likes, comments), sessions
- **Elasticsearch** — hashtag search, user search, explore
- **Django ORM** → custom PostgreSQL sharding layer

### Key Decisions
1. **Fan-out-on-write** for feed — when you post, push to all followers' feeds in Cassandra. Read is a simple lookup.
2. **PostgreSQL sharding by user ID** — all of a user's data on one shard. Cross-shard queries are rare.
3. **Redis for counters** — like/comment counts updated in Redis, asynchronously persisted.
4. **Separate hot/cold storage** — recent photos on fast storage, older photos on cheaper storage.

---

## Case Study 6: Airbnb — Search and Booking

### Challenge
Complex search with dates, location, price, amenities. Booking requires inventory management with no double-booking.

### Database Architecture
- **MySQL** — bookings, reservations, payments (ACID for no double-booking)
- **Elasticsearch** — listing search (geo, date availability, price range, amenities)
- **Redis** — search result cache, session, rate limiting
- **Hive/Spark** — analytics, pricing algorithms, host recommendations

### Key Decisions
1. **Elasticsearch for search** — complex multi-filter search with geo queries. MySQL can't handle this efficiently.
2. **MySQL for bookings** — `SELECT FOR UPDATE` prevents double-booking. Serializable isolation for overlapping date ranges.
3. **Denormalized listings in ES** — listing data + availability + pricing in one ES document for fast search.
4. **Eventual consistency for search** — booking confirmation is ACID (MySQL), but search results can be slightly stale.

---

## Case Study 7: Discord — Voice and Text at Scale

### Challenge
Millions of concurrent users in voice/text channels. Message history searchable. Servers with 500K+ members.

### Database Architecture
- **Cassandra** → **ScyllaDB** — messages (billions of rows, write-heavy). Migrated from Cassandra to ScyllaDB for better latency.
- **PostgreSQL** — users, guilds (servers), channels, roles, permissions
- **Redis** — presence, guild member lists, rate limiting, pubsub for real-time events
- **Elasticsearch** — message search

### Key Decisions
1. **ScyllaDB over Cassandra** — same data model (wide-column), but better tail latencies. C++ vs Java GC pauses.
2. **Message partitioning** — messages bucketed by channel + time window. Reads only scan recent bucket.
3. **Lazy-loading members** — for large servers, member lists loaded on demand, not all at once.

---

## Case Study 8: Shopify — Multi-Tenant E-Commerce

### Challenge
Millions of merchants, each with their own store. Black Friday/Cyber Monday traffic spikes. Zero tolerance for checkout failures.

### Database Architecture
- **MySQL (Rails)** — sharded per pod (group of merchants)
- **Redis** — session, cache, Sidekiq job queue
- **Elasticsearch** — product search per store
- **Kafka** — event streaming, webhook delivery
- **Vitess** — MySQL sharding management

### Key Decisions
1. **Pod-based sharding** — merchants grouped into pods. Each pod has its own MySQL cluster. New merchants assigned to pods with capacity.
2. **Flash sale handling** — Redis-based inventory locking during checkout. Prevents overselling.
3. **Read replicas per pod** — storefront reads from replicas, admin writes to primary.
4. **Separate OLTP/OLAP** — production MySQL for transactions, data warehouse for merchant analytics.

### Lessons
- Pod-based sharding balances isolation with operational complexity
- Checkout is the critical path — cache everything else, protect the database for checkout
- Flash sales need special handling (Redis locks, queue-based checkout)
- Multi-tenant requires per-tenant resource monitoring
