---
name: mongodb-expert
description: >
  Use when designing MongoDB schemas, writing queries/aggregations, or
  reviewing Mongoose models. Trigger on "MongoDB", "Mongoose", "collection",
  "aggregation pipeline", "$lookup", "index".
---

# MongoDB Expert

## When to use this skill
Schema/model design, queries, aggregation pipelines, indexing, or
performance issues in MongoDB (with or without Mongoose).

## Core principles
1. **Model for your access patterns, not for normalization.** Decide how
   data will be read before designing the schema — embed for data that's
   always read together, reference for data that's large, shared, or grows
   unbounded.
2. **Avoid unbounded arrays.** A field that grows without limit (e.g.,
   "comments" embedded in a "post") will eventually hit the 16MB document
   limit and degrade write performance — reference instead.
3. **Index what you query and sort by.** Every query in production code
   should be coverable by an index; check with `.explain()`. Compound
   indexes should match query + sort field order.
4. **Use transactions sparingly.** Multi-document transactions exist but add
   latency/complexity — prefer schema designs (embedding) that make them
   unnecessary where possible.

## Patterns
- **Aggregation pipeline** for reporting/joins: `$match` early to reduce
  documents, then `$lookup`/`$group`/`$project`. Put `$match`/`$sort` before
  `$lookup` when possible to use indexes.
- **Mongoose schema validation + `select: false`** for sensitive fields
  (e.g., password hashes) so they're excluded by default.
- **Soft deletes** (`deletedAt: Date | null`) with a default query filter,
  if records need to be recoverable/audited.

## Anti-patterns
- `$where` or full collection scans on large collections.
- Storing money as floating point — use integer cents or Decimal128.
- Deeply nested embedded documents that are queried/updated independently
  (hard to index and update atomically).
- N+1 queries in application code where a single `$lookup` aggregation would do.

## Checklist before finishing
- [ ] New queries have a supporting index (verified with `.explain()`)
- [ ] Schema avoids unbounded embedded arrays
- [ ] Sensitive fields excluded by default (`select: false` or projection)
- [ ] Aggregation pipelines filter early (`$match` before `$lookup`/`$group`)
- [ ] Migrations/scripts for schema changes are idempotent
