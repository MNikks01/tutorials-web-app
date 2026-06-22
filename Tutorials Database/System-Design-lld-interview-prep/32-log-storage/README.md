# Log Storage System

> Companies: Datadog, Splunk, Elastic, AWS CloudWatch, Loki (Grafana). Tests ingestion, indexing, retention, search.

## 1. Problem Statement

Ingest 10M+ log lines/sec from services; index for fast search by service+time+keyword; retain for N days; support full-text + filter queries; archive cold logs.

## 2. Requirements

### Functional
- Ingest via agent or HTTP.
- Search by (service, timeRange, query).
- Tail (live tail).
- Retention by service.
- Alerts on patterns.

### Non-Functional
- Ingest 1M lines/sec.
- Search p99 < 2s for 24h window.
- 99.9% durable.

### Extended
- Structured logs (JSON).
- Sampling for high-volume.
- PII redaction.

### Out of scope
- Metrics, traces.

## 3. Capacity
See [`capacity-estimation.md`](./capacity-estimation.md).

## 4. Core Entities

| Entity | Purpose |
|---|---|
| **LogEvent** | (service, ts, level, message, fields) |
| **Shard** | Per-tenant or per-service partition |
| **Index** | Inverted (term → postings) + time index |
| **Stream** | Service + level filter as a saved view |
| **Alert** | Pattern + threshold |
| **RetentionPolicy** | Days to keep hot |

## 5. Domain Model

Two-tier storage:
- **Hot** (Elasticsearch / ClickHouse) for last N days.
- **Cold** (S3 + Parquet) for archive.

Inverted index per shard. Time-bucketed segments (e.g., per-hour) for retention drop.

Ingest pipeline: agent → Kafka → indexer → hot store; periodic flush to cold.

## 6. Class Diagram
See [`class-diagram.md`](./class-diagram.md).

## 7. Sequence Diagrams
See [`sequence-diagram.md`](./sequence-diagram.md).

## 8. State Diagram
N/A.

## 9. API
See [`api-design.md`](./api-design.md).

## 10. Storage
See [`database-design.md`](./database-design.md).

## 11. Patterns
Strategy (storage backend), Adapter (cloud APIs), Observer (alerting on stream), Builder (query).

## 12. SOLID
Standard.

## 13. Concurrency
- Producers append; consumers index in batches.
- Backpressure via Kafka.

## 14. Scalability
- Horizontal Kafka + indexer fleet.
- Index per shard; shards by `(serviceId, hour)`.

## 15. Reliability
- Acks at Kafka.
- Dead-letter for unparseable.
- Idempotent indexing by `(source, offset)`.

## 16. Security
- mTLS agent → ingest.
- Per-tenant access.
- PII redaction stage.

## 17. Extensibility
- Structured field extraction via parsers.
- New retention tiers.

## 18. Tradeoffs

| Decision | Alt | Why |
|---|---|---|
| Kafka buffer | Direct ingest | Backpressure + replay |
| Hot/cold tier | All-Elasticsearch | Cost; ES expensive at TB scale |
| Inverted index per shard | Single global | Independent retention drop |

## 19. Interview Discussion

**Q: How do you handle ingest spike?**
A: Kafka absorbs; indexers scale based on consumer lag.

**Q: How do you search 30 days?**
A: Hot tier last 7d in ES; older in S3 Parquet queried by Athena/Trino.

**Q: How do you guarantee log ordering?**
A: Per-source partitioning in Kafka; ingest order preserved within a source.

## 20. Roadmap
v1 — JSON ingest + ES + retention.
v2 — sampling, alerting, live tail.
v3 — full hot/cold tier, multi-region.
v4 — ML anomaly detection.

## 21. Code
See [`implementation-notes.md`](./implementation-notes.md).

## 22. Tests
- Ingest survives indexer crash (Kafka replay).
- Query merges results from hot + cold tier.
- Retention drops segments > N days.
