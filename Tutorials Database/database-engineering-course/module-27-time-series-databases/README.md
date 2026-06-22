# Module 27: Time-Series Databases

## Introduction

Time-series databases are optimized for data that arrives as a sequence of timestamped measurements — server metrics, IoT sensor readings, financial ticks, application logs. They handle write-heavy workloads (millions of data points per second) and time-range queries (aggregate data over the last hour/day/week) far more efficiently than general-purpose databases.

## Why It Exists

A standard PostgreSQL table storing metrics generates millions of rows daily. Querying "average CPU usage per minute for the last 24 hours" on such a table is slow without careful partitioning and aggregation. Time-series databases optimize the storage engine, query language, and data lifecycle for exactly these patterns.

## Core Concepts

### Time-Series Data Characteristics

```
timestamp                | host      | metric     | value
─────────────────────────┼───────────┼────────────┼──────
2024-01-15T10:00:00Z     | server-1  | cpu_usage  | 45.2
2024-01-15T10:00:00Z     | server-1  | memory_mb  | 2048
2024-01-15T10:00:01Z     | server-1  | cpu_usage  | 47.1
2024-01-15T10:00:01Z     | server-2  | cpu_usage  | 32.8
```

**Properties:**
- **Append-only**: Data is inserted, rarely updated or deleted
- **Time-ordered**: Queries are almost always over time ranges
- **High volume**: Thousands to millions of data points per second
- **Retention-based**: Old data is downsampled or deleted automatically
- **Tag-based**: Each series is identified by tags (host, region, metric name)

### Time-Series Storage Optimization

```mermaid
graph TD
    subgraph "General-Purpose DB"
        GP[Row-based storage]
        GP --> GPI[Index on timestamp]
        GP --> GPQ[Query scans index + rows]
    end
    
    subgraph "Time-Series DB"
        TS[Column-oriented, time-ordered blocks]
        TS --> TSC[Delta/Gorilla compression]
        TS --> TSQ[Block-level time pruning]
    end
```

**Key optimizations:**
- **Columnar storage**: Values for the same metric stored contiguously (better compression, faster aggregation)
- **Delta encoding**: Store differences between consecutive timestamps (1, 1, 1, 1... instead of full timestamps)
- **Gorilla compression**: Float compression achieving 12x ratios on real-world metrics
- **Time-partitioned chunks**: Data divided by time ranges, enabling partition pruning and efficient retention

### Retention Policies

```
Raw data:      keep 7 days     (1-second resolution)
5-min rollups: keep 30 days    (aggregated averages)
1-hour rollups: keep 1 year    (further aggregated)
1-day rollups:  keep forever   (long-term trends)
```

### Downsampling

```
Raw: 86,400 points per day per metric (1/second)
5-min avg: 288 points per day per metric
1-hour avg: 24 points per day per metric
1-day avg: 1 point per day per metric

100 servers × 50 metrics × 86,400 = 432M points/day (raw)
100 servers × 50 metrics × 288 = 1.44M points/day (5-min)
```

### Time-Series Database Landscape

| Database | Architecture | Query Language | Best For |
|----------|-------------|---------------|----------|
| **InfluxDB** | Custom TSM engine | InfluxQL / Flux | Metrics, IoT, standalone |
| **TimescaleDB** | PostgreSQL extension | SQL | When you need SQL + time-series |
| **Prometheus** | Pull-based, local storage | PromQL | Kubernetes monitoring |
| **QuestDB** | Column-oriented | SQL | High-performance ingestion |
| **ClickHouse** | Column-oriented OLAP | SQL | Analytics at petabyte scale |

## Production Use Cases

### DevOps Monitoring Stack

```mermaid
graph LR
    Apps[Applications] -->|Metrics| Prometheus[Prometheus]
    Servers[Servers] -->|Metrics| Telegraf[Telegraf Agent]
    Telegraf --> InfluxDB[InfluxDB]
    Prometheus --> Grafana[Grafana Dashboards]
    InfluxDB --> Grafana
```

## Common Mistakes

1. **Using PostgreSQL for metrics** — works at small scale but degrades without partitioning
2. **Not setting retention policies** — metrics data grows unbounded
3. **High cardinality tags** — unique values per tag (e.g., user_id as a tag) explodes the index

## Interview Questions

1. **Q: What is a time-series database and when would you use one?**
   A: A TSDB is optimized for timestamped, append-only data with time-range queries. Use for server/application metrics, IoT sensor data, financial data, and any workload where data arrives continuously and is queried by time range. They achieve 10-100x better compression and query performance than general-purpose databases for these patterns through columnar storage, delta encoding, and time-partitioned chunks.

## Summary

Time-series databases are specialized for the most common operational data pattern: timestamped measurements that arrive continuously and are queried by time range. Understanding compression, retention, downsampling, and cardinality management is essential for monitoring infrastructure at scale.
