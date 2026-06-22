# Database Design Patterns Cheatsheet

## Caching Patterns
| Pattern | Flow | Use When |
|---------|------|----------|
| **Cache-Aside** | App → Cache (miss) → DB → Cache | Most common; app controls cache |
| **Write-Through** | App → Cache → DB (sync) | Need cache consistency |
| **Write-Behind** | App → Cache → DB (async) | Write-heavy, can tolerate lag |
| **Read-Through** | App → Cache (auto-fetches from DB) | Cache library handles loading |

## Data Modeling Patterns
| Pattern | Description | Use Case |
|---------|-------------|----------|
| **Polymorphic** | Single collection, `type` field | Products with varying attributes |
| **Bucket** | Group time-series into documents | IoT sensors, logs |
| **Computed** | Pre-compute aggregations | Dashboards, counters |
| **Subset** | Embed most-used fields only | Product listing vs detail |
| **Outlier** | Handle unbounded arrays | Social media posts with viral engagement |

## Scaling Patterns
| Pattern | What | When |
|---------|------|------|
| **Read Replicas** | Route reads to replicas | Read-heavy workload |
| **CQRS** | Separate read/write models | Different read/write patterns |
| **Partitioning** | Split table by range/hash | Large single tables (>100M rows) |
| **Sharding** | Split across servers | Single server capacity exceeded |
| **Event Sourcing** | Store events, derive state | Audit trail, temporal queries |

## Multi-Tenancy Patterns
| Pattern | Isolation | Complexity | Cost |
|---------|-----------|------------|------|
| **Database per tenant** | Highest | High (many DBs) | Highest |
| **Schema per tenant** | High | Medium | Medium |
| **Shared schema + RLS** | Medium | Low | Lowest |
| **Discriminator column** | Low | Lowest | Lowest |

## Connection Management
```
Pool size = (CPU cores × 2) + effective_spindle_count
Example: 4 cores, SSD → pool size ≈ 10

Rule of thumb:
- Start with max_connections = 100
- Use PgBouncer for > 100 app instances
- Each PostgreSQL connection ≈ 10MB RAM
```
