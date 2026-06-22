# Database Engineering Roadmap

## Learning Path Visualization

```mermaid
graph TD
    A[MERN Developer] --> B[Phase 1: Foundations]
    B --> C[Phase 2: Document DBs]
    B --> D[Phase 3: Key-Value Stores]
    C --> E[Phase 4: Search & Time-Series]
    D --> E
    E --> F[Phase 5: Graph DBs]
    E --> G[Phase 6: Vector DBs]
    F --> H[Phase 7: Distributed Systems]
    G --> H
    H --> I[Phase 8: Production Engineering]
    I --> J[Phase 9: Architecture & AI]
    J --> K[Database Engineer]
    J --> L[AI Infrastructure Engineer]
    J --> M[Distributed Systems Architect]
```

## Phase 1: Foundations & SQL (Weeks 1-6)

```mermaid
graph LR
    M1[Module 1: Intro] --> M2[Module 2: History]
    M2 --> M3[Module 3: Data Modeling]
    M3 --> M4[Module 4: Relational DBs]
    M4 --> M5[Module 5: SQL Fundamentals]
    M5 --> M6[Module 6: Advanced SQL]
    M6 --> M7[Module 7: Normalization]
    M7 --> M8[Module 8: Indexes]
    M8 --> M9[Module 9: Transactions & ACID]
    M9 --> M10[Module 10: Query Optimization]
    M10 --> M11[Module 11: PostgreSQL]
    M11 --> M12[Module 12: MySQL]
```

**Outcome:** You can design normalized schemas, write complex SQL, understand query plans, and operate PostgreSQL/MySQL in production.

## Phase 2: Document Databases (Weeks 7-9)

```mermaid
graph LR
    M13[Module 13: NoSQL Fundamentals] --> M14[Module 14: Document DBs]
    M14 --> M15[Module 15: MongoDB Deep Dive]
    M15 --> M16[Module 16: MongoDB Performance]
    M16 --> M17[Module 17: MongoDB Replication]
    M17 --> M18[Module 18: MongoDB Sharding]
```

**Outcome:** You understand MongoDB at the engine level — WiredTiger, BSON encoding, oplog, chunk migration, and can design sharded clusters.

## Phase 3: Key-Value Stores (Weeks 10-11)

```mermaid
graph LR
    M19[Module 19: Key-Value DBs] --> M20[Module 20: Redis]
    M20 --> M21[Module 21: Redis Caching]
    M21 --> M22[Module 22: Redis Pub/Sub]
    M22 --> M23[Module 23: Redis Streams]
```

**Outcome:** You can implement caching layers, real-time messaging, event streams, distributed locks, and rate limiters with Redis.

## Phase 4: Search & Time-Series (Weeks 12-14)

```mermaid
graph LR
    M24[Module 24: Search DBs] --> M25[Module 25: Elasticsearch]
    M25 --> M26[Module 26: OpenSearch]
    M27[Module 27: Time-Series DBs] --> M28[Module 28: InfluxDB]
    M28 --> M29[Module 29: TimescaleDB]
```

**Outcome:** You can build production search systems and time-series monitoring pipelines.

## Phase 5: Graph Databases (Weeks 15-16)

```mermaid
graph LR
    M30[Module 30: Graph DBs] --> M31[Module 31: Neo4j]
    M31 --> M32[Module 32: Amazon Neptune]
```

**Outcome:** You can model graph problems and build social networks, recommendation engines, and fraud detection systems.

## Phase 6: Vector Databases (Weeks 17-19)

```mermaid
graph LR
    M33[Module 33: Vector DBs] --> M34[Module 34: Pinecone]
    M34 --> M35[Module 35: Qdrant]
    M35 --> M36[Module 36: Weaviate]
    M36 --> M37[Module 37: Milvus]
```

**Outcome:** You understand embeddings, ANN algorithms (HNSW, IVF), and can build AI-powered search and retrieval systems.

## Phase 7: Distributed Systems (Weeks 20-22)

```mermaid
graph LR
    M38[Module 38: Distributed Systems] --> M39[Module 39: Replication]
    M39 --> M40[Module 40: Partitioning]
    M40 --> M41[Module 41: Sharding]
    M41 --> M42[Module 42: Consistency Models]
    M42 --> M43[Module 43: CAP Theorem]
    M43 --> M44[Module 44: Eventual Consistency]
```

**Outcome:** You can reason about distributed database trade-offs, design replication topologies, and choose consistency models.

## Phase 8: Production Engineering (Weeks 23-28)

```mermaid
graph LR
    M45[Module 45: HA] --> M46[Module 46: Backups]
    M46 --> M47[Module 47: DR]
    M48[Module 48: Security] --> M49[Module 49: Encryption]
    M49 --> M50[Module 50: Auditing]
    M51[Module 51: Monitoring] --> M52[Module 52: Tuning]
    M53[Module 53: Docker] --> M54[Module 54: K8s]
    M54 --> M55[Module 55: AWS]
```

**Outcome:** You can run databases in production with proper security, monitoring, backups, and disaster recovery across Docker, Kubernetes, and AWS.

## Phase 9: Architecture & AI (Weeks 29-32)

```mermaid
graph LR
    M56[Module 56: System Design] --> M57[Module 57: Large-Scale Architectures]
    M57 --> M58[Module 58: AI & Vector Search]
    M58 --> M59[Module 59: RAG Systems]
    M59 --> M60[Module 60: Production DB Engineering]
```

**Outcome:** You can design database architectures for millions of users, build RAG systems, and operate databases like a principal engineer.

## Milestone Projects

| After Phase | Project |
|-------------|---------|
| Phase 1 | Banking Database Design |
| Phase 1 | E-commerce Database Design |
| Phase 2 | Social Network Database |
| Phase 3 | Chat Application + Redis Caching Layer |
| Phase 4 | Search Engine |
| Phase 5 | Recommendation System |
| Phase 4 | Time-Series Monitoring System |
| Phase 6 | RAG Knowledge Base |
| Phase 9 | 10M User Architecture Design |

## Time Estimate

| Track | Duration |
|-------|----------|
| Full-time study (4-6 hrs/day) | ~16 weeks |
| Part-time study (2 hrs/day) | ~32 weeks |
| Weekend study (weekends only) | ~48 weeks |

