# Database Engineering Projects

10 hands-on projects that progressively build your database engineering skills. Each project uses the MERN stack and integrates multiple database technologies.

---

## Project 1: Multi-Database Blog Platform

**Databases**: PostgreSQL, Redis, Elasticsearch
**Difficulty**: Beginner → Intermediate

### Overview
Build a blog platform that uses PostgreSQL for structured data, Redis for caching and sessions, and Elasticsearch for full-text search.

### Requirements
- User registration/login with sessions stored in Redis
- CRUD for blog posts stored in PostgreSQL
- Full-text search with Elasticsearch (sync posts via change listener)
- Comment system with nested replies
- Tag-based filtering with faceted search
- Cache popular posts in Redis (cache-aside pattern)

### Schema Design

```sql
-- PostgreSQL
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE posts (
    id SERIAL PRIMARY KEY,
    author_id INTEGER REFERENCES users(id),
    title VARCHAR(500) NOT NULL,
    slug VARCHAR(500) UNIQUE NOT NULL,
    content TEXT NOT NULL,
    status VARCHAR(20) DEFAULT 'draft',
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE tags (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE post_tags (
    post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
    tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (post_id, tag_id)
);

CREATE TABLE comments (
    id SERIAL PRIMARY KEY,
    post_id INTEGER REFERENCES posts(id) ON DELETE CASCADE,
    user_id INTEGER REFERENCES users(id),
    parent_id INTEGER REFERENCES comments(id),
    content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_posts_author ON posts(author_id);
CREATE INDEX idx_posts_status_published ON posts(status, published_at DESC);
CREATE INDEX idx_comments_post ON comments(post_id, created_at);
```

### Key Learning Outcomes
- PostgreSQL schema design with foreign keys and indexes
- Redis session management and caching patterns
- Elasticsearch indexing and search queries
- Data synchronization between databases

---

## Project 2: Real-Time Chat Application

**Databases**: MongoDB, Redis
**Difficulty**: Intermediate

### Overview
Build a real-time chat app using MongoDB for message history, Redis Pub/Sub for real-time delivery, and WebSockets.

### Requirements
- Direct messaging and group chats
- MongoDB stores conversation history
- Redis Pub/Sub for real-time message delivery across server instances
- Online/offline presence tracking with Redis
- Typing indicators with Redis (TTL keys)
- Message read receipts
- File attachments (store metadata in MongoDB, files in S3)

### Schema Design

```javascript
// MongoDB collections

// conversations
{
  _id: ObjectId,
  type: 'direct' | 'group',
  name: 'Engineering Team',         // for groups
  members: [ObjectId],              // user IDs
  lastMessage: {
    content: 'Hey everyone',
    senderId: ObjectId,
    timestamp: ISODate
  },
  createdAt: ISODate
}

// messages (sharded by conversationId)
{
  _id: ObjectId,
  conversationId: ObjectId,
  senderId: ObjectId,
  content: 'Hello!',
  type: 'text' | 'image' | 'file',
  attachments: [{ url, filename, size }],
  readBy: [{ userId: ObjectId, readAt: ISODate }],
  createdAt: ISODate
}
// Index: { conversationId: 1, createdAt: -1 }
```

### Key Learning Outcomes
- MongoDB document modeling for chat data
- Redis Pub/Sub for real-time messaging
- WebSocket integration with database persistence
- Scaling real-time systems with Redis

---

## Project 3: E-Commerce Platform

**Databases**: PostgreSQL, MongoDB, Redis, Elasticsearch
**Difficulty**: Intermediate → Advanced

### Overview
Full e-commerce platform with polyglot persistence — each database handles what it does best.

### Requirements
- PostgreSQL: Users, orders, payments, inventory (ACID transactions)
- MongoDB: Product catalog with flexible attributes per category
- Redis: Shopping cart, session, rate limiting, flash sale locks
- Elasticsearch: Product search with autocomplete, filters, facets
- Inventory management with optimistic locking
- Order processing with distributed transactions (saga pattern)

### Architecture

```
API Gateway (Express.js)
├── Auth Service        → PostgreSQL (users), Redis (sessions)
├── Product Service     → MongoDB (catalog), Elasticsearch (search)
├── Cart Service        → Redis (cart data)
├── Order Service       → PostgreSQL (orders, payments)
├── Inventory Service   → PostgreSQL (stock, reservations)
└── Notification Service → Redis Streams (events)
```

### Key Learning Outcomes
- Polyglot persistence architecture
- ACID transactions for financial data
- Distributed transaction patterns (saga)
- Search with facets and autocomplete

---

## Project 4: Analytics Dashboard

**Databases**: TimescaleDB, Redis, PostgreSQL
**Difficulty**: Intermediate

### Overview
Build a web analytics dashboard that tracks page views, user events, and generates real-time and historical reports.

### Requirements
- Ingest millions of events per day into TimescaleDB
- Real-time counters with Redis (HyperLogLog for unique visitors)
- Continuous aggregates for hourly/daily rollups
- Dashboard API with time-range queries
- Retention policies (raw data: 30 days, aggregated: 1 year)
- Compression for historical data

### Schema Design

```sql
-- TimescaleDB
CREATE TABLE events (
    time TIMESTAMPTZ NOT NULL,
    site_id INTEGER NOT NULL,
    page VARCHAR(500),
    event_type VARCHAR(50),
    user_id VARCHAR(100),
    session_id VARCHAR(100),
    country VARCHAR(2),
    device VARCHAR(20),
    browser VARCHAR(50),
    referrer VARCHAR(500)
);

SELECT create_hypertable('events', 'time');
CREATE INDEX idx_events_site_time ON events (site_id, time DESC);

-- Continuous aggregate
CREATE MATERIALIZED VIEW hourly_stats
WITH (timescaledb.continuous) AS
SELECT
    time_bucket('1 hour', time) AS hour,
    site_id,
    count(*) AS pageviews,
    count(DISTINCT session_id) AS sessions,
    count(DISTINCT user_id) AS users
FROM events
GROUP BY 1, 2;

-- Retention
SELECT add_retention_policy('events', INTERVAL '30 days');
```

### Key Learning Outcomes
- Time-series data modeling and ingestion
- Continuous aggregates and materialized views
- Real-time counting with Redis HyperLogLog
- Data retention and compression strategies

---

## Project 5: Social Network

**Databases**: PostgreSQL, Neo4j, Redis, Elasticsearch
**Difficulty**: Advanced

### Overview
Build a social network with graph-based friend recommendations, news feed, and search.

### Requirements
- PostgreSQL: User profiles, posts, authentication
- Neo4j: Social graph (friendships, followers, recommendations)
- Redis: News feed cache, notification counters, online status
- Elasticsearch: People and post search
- Friend recommendation engine (friends-of-friends, mutual interests)
- Fan-out-on-write news feed

### Graph Queries

```cypher
// Friend recommendations (friends of friends who aren't already friends)
MATCH (me:User {id: $userId})-[:FRIENDS_WITH]->(friend)-[:FRIENDS_WITH]->(suggestion)
WHERE NOT (me)-[:FRIENDS_WITH]->(suggestion)
  AND me <> suggestion
WITH suggestion, COUNT(friend) AS mutualFriends
ORDER BY mutualFriends DESC
LIMIT 10
RETURN suggestion.name, suggestion.id, mutualFriends

// Shortest path between two users
MATCH path = shortestPath(
  (a:User {id: $userId1})-[:FRIENDS_WITH*..6]-(b:User {id: $userId2})
)
RETURN path
```

### Key Learning Outcomes
- Graph database modeling for social relationships
- Graph algorithms for recommendations
- Fan-out-on-write vs fan-out-on-read feed patterns
- Multi-database data consistency

---

## Project 6: Document Management System with AI Search

**Databases**: PostgreSQL (pgvector), Redis, MongoDB
**Difficulty**: Advanced

### Overview
Build a document management system with AI-powered semantic search using RAG.

### Requirements
- Upload and store documents (PDF, DOCX, TXT)
- Extract text, chunk, and generate embeddings
- Semantic search with pgvector
- Hybrid search (vector + keyword)
- Chat with your documents (RAG)
- Document versioning and access control
- Redis cache for frequent queries and embeddings

### Key Learning Outcomes
- Vector embeddings and similarity search
- RAG pipeline implementation
- Hybrid search strategies
- Document processing pipelines

---

## Project 7: IoT Sensor Platform

**Databases**: TimescaleDB, Redis, PostgreSQL
**Difficulty**: Intermediate → Advanced

### Overview
Platform for ingesting, storing, and visualizing IoT sensor data at scale.

### Requirements
- High-throughput ingestion (10K+ events/second)
- TimescaleDB for time-series storage with compression
- Redis Streams for real-time processing pipeline
- Alert rules (threshold-based) with Redis Pub/Sub
- Device management in PostgreSQL
- Dashboard with real-time and historical views
- Downsampling for long-range queries

### Key Learning Outcomes
- High-throughput data ingestion
- Time-series storage optimization
- Stream processing with Redis Streams
- Real-time alerting systems

---

## Project 8: Multi-Tenant SaaS Platform

**Databases**: PostgreSQL (with RLS), Redis, Elasticsearch
**Difficulty**: Advanced

### Overview
Build a multi-tenant SaaS application with proper tenant isolation using PostgreSQL Row-Level Security.

### Requirements
- Tenant isolation with RLS (shared database, shared schema)
- Per-tenant connection pooling configuration
- Tenant-specific search indexes in Elasticsearch
- Redis cache with tenant-prefixed keys
- Tenant management (provisioning, billing, usage tracking)
- Data export per tenant (GDPR compliance)
- Query performance isolation between tenants

### Key Learning Outcomes
- Multi-tenant database architecture patterns
- Row-Level Security implementation
- Tenant isolation at every layer
- GDPR compliance patterns

---

## Project 9: Event-Driven Microservices

**Databases**: PostgreSQL, MongoDB, Redis Streams, Elasticsearch
**Difficulty**: Advanced

### Requirements
- 4+ microservices, each owning its database
- Event-driven communication via Redis Streams
- Saga pattern for distributed transactions
- CQRS with event sourcing
- API Gateway with rate limiting (Redis)
- Distributed tracing of database queries

### Key Learning Outcomes
- Database-per-service pattern
- Event sourcing and CQRS
- Saga pattern for consistency
- Cross-service data queries

---

## Project 10: Database-as-a-Service Platform

**Databases**: PostgreSQL, MongoDB, Redis (managed instances)
**Difficulty**: Expert

### Overview
Build a simplified DBaaS platform that provisions, monitors, and manages database instances.

### Requirements
- Provision PostgreSQL/MongoDB/Redis instances via Docker
- Connection pooling and credential management
- Automated backups with restore capability
- Monitoring dashboard (connections, QPS, latency, storage)
- Alerting on threshold violations
- Scaling (vertical resize)
- Multi-tenant billing based on usage

### Key Learning Outcomes
- Database lifecycle management
- Automated provisioning and configuration
- Monitoring and alerting systems
- Production operations automation
