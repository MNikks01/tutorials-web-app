# Skill: MongoDB (reference only)

> **Not the product database.** DocsHub uses PostgreSQL + Prisma (`project/tech-stack.md`).
> This is reference knowledge for evaluating document stores or integrating a third-party
> system that ships Mongo. Any move to Mongo for product data requires an ADR.

## When a document store _might_ fit

Schema-flexible, denormalized, high-write event/log data with no heavy relational joins.
DocsHub's data is relational (categories→docs→chapters→pages, users→subscriptions), so
Postgres wins.

## If used (good practice)

- Model around access patterns; embed bounded sub-documents, reference unbounded ones.
- Always define schemas/validation (Mongoose or JSON Schema validators) — flexibility ≠ no
  schema.
- Index every query path; watch unbounded array growth and 16MB doc limits.
- Use transactions (replica set) for multi-doc invariants. Read/write concerns set explicitly.
- Avoid `$where`/unparameterized queries (NoSQL injection). Validate input with Zod first.

## Migration note

Comparable Postgres alternative for flexible fields: `jsonb` columns with GIN indexes — often
removes the need for a separate document store entirely.
