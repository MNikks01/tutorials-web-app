# Parking Lot Multi-Threaded — Database Design

Same schema as `01-parking-lot/database-design.md`. Concurrency-specific differences:

## Critical Allocation Query

For multi-JVM correctness, the in-memory model alone isn't enough. Use:

```sql
WITH candidate AS (
    SELECT id FROM spots
    WHERE floor_id = ANY($1::int[])
      AND spot_type = $2
      AND status = 'AVAILABLE'
    ORDER BY id
    LIMIT 1
    FOR UPDATE SKIP LOCKED      -- key for concurrent gates
)
UPDATE spots
SET status='RESERVED', reserved_at=now(), current_ticket=$3, version=version+1
FROM candidate
WHERE spots.id = candidate.id
RETURNING spots.id;
```

`SKIP LOCKED` is the killer feature: concurrent gates pick disjoint candidates without blocking.

## Multi-Spot Atomic Reservation

```sql
BEGIN;
  -- Sort the requested spot IDs canonically before locking
  SELECT id FROM spots WHERE id = ANY($1::text[])
    ORDER BY id FOR UPDATE;

  -- Verify all still AVAILABLE
  SELECT count(*) FROM spots
   WHERE id = ANY($1) AND status = 'AVAILABLE';
  -- if count != length, ROLLBACK and retry

  UPDATE spots SET status='RESERVED', ... WHERE id = ANY($1);
COMMIT;
```

`ORDER BY id` is the deadlock antidote — Postgres acquires row locks in that order across transactions.

## Connection Pool Sizing

Under 1,000 RPS allocations:
- Avg query 5 ms → ~5 connections busy on average.
- Pool size 20 with a queue.
- Pool monitor alerts at 80% saturation.

## Index Hot Path

`spots(floor_id, spot_type, status)` is the only index touched on the hot path; keep it small (~150 B/row × 5,000 rows = 750 KB).

## Replication

Read replicas help with display board reads. **Never** route allocations to a replica — replication lag breaks correctness.

## Sharding

For mega-operators: shard by `lot_id`. Each lot is a closed system.

## Note

All other tables, retention, and migration concerns are identical to the base problem.
