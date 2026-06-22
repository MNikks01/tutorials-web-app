# Log Storage — Storage

Hot: Elasticsearch index per (service, day): `logs-{service}-{YYYY.MM.DD}`.
- Inverted index on `message`, `level`, `fields.*`.
- Time-based aliases for retention drop.

Cold: S3 Parquet partitioned by (service, year, month, day).

Catalog (PG):
```sql
CREATE TABLE log_segments (
  service TEXT, day DATE, tier TEXT,    -- HOT, COLD
  location TEXT, event_count BIGINT, size_bytes BIGINT,
  PRIMARY KEY (service, day, tier)
);
```

Retention policy table:
```sql
CREATE TABLE retention_policies (service TEXT PRIMARY KEY, hot_days INT, cold_days INT);
```
