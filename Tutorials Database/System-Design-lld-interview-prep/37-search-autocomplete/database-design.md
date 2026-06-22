# Autocomplete — Storage

Trie kept in-memory per server. Frequency updates aggregated in Redis sorted sets, periodically merged into trie snapshot.

```sql
CREATE TABLE query_frequency (
  locale TEXT, query TEXT, count BIGINT,
  last_selected_at TIMESTAMPTZ,
  PRIMARY KEY (locale, query)
);
```

Snapshot persisted to S3 every hour; trie rebuilt on deploy.
