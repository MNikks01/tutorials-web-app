# Recurrent Meeting Scheduler — Database Design

```sql
CREATE TABLE series (
  id TEXT PRIMARY KEY,
  template_meeting_id TEXT NOT NULL REFERENCES meetings(id),
  freq TEXT NOT NULL CHECK (freq IN ('DAILY','WEEKLY','MONTHLY','YEARLY')),
  interval INT NOT NULL DEFAULT 1,
  by_day TEXT[],
  by_month_day INT[],
  by_set_pos INT[],
  wkst TEXT DEFAULT 'MO',
  count INT,
  until_utc TIMESTAMPTZ,
  horizon_utc TIMESTAMPTZ NOT NULL,        -- hard cap for safety
  predecessor_series_id TEXT REFERENCES series(id),    -- for split chain
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX series_status ON series(status);

CREATE TABLE series_exdates (
  series_id TEXT REFERENCES series(id) ON DELETE CASCADE,
  original_start_utc TIMESTAMPTZ NOT NULL,
  added_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (series_id, original_start_utc)
);

CREATE TABLE series_overrides (
  series_id TEXT REFERENCES series(id) ON DELETE CASCADE,
  original_start_utc TIMESTAMPTZ NOT NULL,
  new_start_utc TIMESTAMPTZ,
  new_end_utc TIMESTAMPTZ,
  new_title TEXT,
  new_room_id TEXT,
  PRIMARY KEY (series_id, original_start_utc)
);

-- Materialized cache for fast reads (rebuilt on series change)
CREATE TABLE series_occurrences_cache (
  series_id TEXT REFERENCES series(id),
  sequence INT,
  start_utc TIMESTAMPTZ,
  end_utc TIMESTAMPTZ,
  is_override BOOLEAN,
  PRIMARY KEY (series_id, sequence)
);
CREATE INDEX soc_start ON series_occurrences_cache(start_utc);
```

## Notes

- `predecessor_series_id` links split series in a chain — useful for audit ("show full edit history").
- `horizon_utc` defaults to `min(until, now + interval '5 years')` to bound materialization.
- The cache is invalidated on any edit to the series, its EXDATEs, or overrides.

## Indexes

- `soc_start` enables fast window queries: `WHERE start_utc BETWEEN $from AND $to`.
- `series_status` powers nightly cleanup of cancelled series.

## Sharding

Co-locate `series_*` with the owning `meetings` shard. Cross-shard reads only at the calendar-aggregation layer.
