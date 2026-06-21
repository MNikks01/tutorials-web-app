# 04 — Database Schema

> **Source of truth:** `.claude/project/database-schema.md` (entity definitions, columns,
> indexes, conventions). This doc adds the visual ER diagram. If they disagree, the
> `.claude/project` file wins.

## Entity-relationship diagram

```mermaid
erDiagram
  User ||--o{ Subscription : has
  User ||--|| Entitlement : derives
  User ||--o{ Bookmark : makes
  User ||--o{ ReadingProgress : tracks
  User ||--o{ Download : requests
  User ||--o{ Post : authors
  User ||--o{ Comment : writes
  User ||--o{ AuditLog : actor

  Category ||--o{ Category : parent
  Category ||--o{ Doc : contains
  Category ||--o{ Guide : contains
  Category ||--o{ Post : contains

  Doc ||--o{ Chapter : has
  Chapter ||--o{ Page : has
  Doc ||--o{ Page : flat-index
  Doc }o--o{ Tag : tagged
  Page }o--o{ Tag : tagged
  Post }o--o{ Tag : tagged

  Post ||--o{ Comment : has
  Post ||--o{ Reaction : has
  Comment ||--o{ Comment : replies

  AiTool }o--|| Category : categorized
```

## Status enums

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> IN_REVIEW
  IN_REVIEW --> PUBLISHED
  IN_REVIEW --> DRAFT
  PUBLISHED --> ARCHIVED
  ARCHIVED --> PUBLISHED
```

## Entity summary

- **Identity:** User, Account, Session, VerificationToken (Auth.js); Role enum.
- **Billing:** Subscription (Stripe-synced), Entitlement (derived/cached).
- **Docs:** Category (self-nesting), Doc → Chapter → Page; Tag + join tables.
- **Guides:** Guide (standalone, difficulty, steps).
- **AI tools:** AiTool (category enum, pricing model, latest model, features[]).
- **Blog:** Post, Comment (nested), Reaction; PostTag.
- **Engagement:** Bookmark, ReadingProgress, Download, NewsletterSubscriber.
- **Ops:** AuditLog, FeatureFlag.

## Conventions (recap)

UUID PKs · `createdAt`/`updatedAt` everywhere · soft-delete authored content · money in minor
units · UTC · enums for status/role · search in Typesense with `tsvector` fallback on Page ·
additive Prisma migrations only (expand→migrate→contract for breaking changes).
