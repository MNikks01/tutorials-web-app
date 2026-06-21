# Database Schema (PostgreSQL / Prisma)

Authoritative data model. Implemented in `packages/database/prisma/schema.prisma`.

## Conventions

- UUID (`@id @default(uuid())`) primary keys; `cuid()` acceptable for high-write tables.
- `createdAt`/`updatedAt` timestamps on every table.
- Soft-delete (`deletedAt`) on user-authored content; hard delete elsewhere.
- All money in integer minor units; all times UTC.
- Enums for status/role fields.

## Core entities

### Identity & access

- **User** — `id, email (unique), name, image, role (enum), createdAt, updatedAt`.
- **Account / Session / VerificationToken** — Auth.js standard tables (OAuth + email).
- **Role enum** — `GUEST | USER | SUBSCRIBER | EDITOR | ADMIN`.

### Billing

- **Subscription** — `id, userId, stripeCustomerId, stripeSubscriptionId, status (enum:
ACTIVE|TRIALING|PAST_DUE|CANCELED), priceId, currentPeriodEnd, cancelAtPeriodEnd`.
- **Entitlement** (derived/cached) — `userId, plan, canDownloadBundles (bool), adsDisabled`.

### Content — documentation

- **Category** — `id, name, slug (unique), description, icon, order, parentId? (self-rel)`.
- **Doc** — top-level documentation set (e.g. "Docker"): `id, title, slug (unique),
categoryId, summary, logo, status (DRAFT|PUBLISHED|ARCHIVED), version, isPremium (bool),
authorId, seo (json), createdAt, updatedAt, publishedAt`.
- **Chapter** — `id, docId, title, slug, order`.
- **Page** — `id, chapterId, docId, title, slug, order, mdx (text), toc (json), readingTime,
status, isPremium, seo (json)`. Unique `(docId, slug)`.
- **Tag** + **DocTag / PageTag** join tables.

### Content — setup guides

- **Guide** — `id, title, slug, summary, difficulty (enum), categoryId, mdx, steps (json),
status, isPremium, seo, authorId, publishedAt`. (Guides are page-like, standalone.)

### Content — AI tools directory

- **AiTool** — `id, name, slug (unique), description, websiteUrl, logo, category (enum:
CHATBOTS|CODING|DESIGN|VIDEO|AUDIO|RESEARCH|PRODUCTIVITY|AGENTS|MCP|AUTOMATION|SEARCH|
WRITING), pricingModel (FREE|FREEMIUM|PAID), priceFrom, latestModel, releaseDate,
features (string[]), status, createdAt, updatedAt`.

### Content — blog

- **Post** — `id, title, slug (unique), excerpt, coverImage, mdx, status, isAiGenerated,
authorId, categoryId, publishedAt, seo (json)`.
- **PostTag** join. **Comment** — `id, postId, userId, body, parentId?, createdAt`.
- **Reaction** — `id, postId, userId, type (enum), unique (postId,userId,type)`.

### Engagement

- **Bookmark** — `id, userId, pageId? / docId? / postId?, createdAt`.
- **ReadingProgress** — `id, userId, pageId, percent, lastReadAt`. Unique `(userId,pageId)`.
- **Download** — `id, userId, kind (PAGE|DOC|CATEGORY|BUNDLE), targetId, s3Key, expiresAt,
createdAt`.
- **NewsletterSubscriber** — `id, email (unique), status, source, createdAt`.

### Ops

- **AuditLog** — `id, actorId?, action, entity, entityId, metadata (json), ip, createdAt`.
- **FeatureFlag** — `key, enabled, payload (json)` (or delegate to PostHog).

## Key relationships

```
Category 1─* Doc 1─* Chapter 1─* Page
Category 1─* Guide
User 1─* Bookmark / ReadingProgress / Download / Subscription / Post / Comment
Doc *─* Tag   Post *─* Tag
```

## Indexing

- `slug` unique indexes on Doc/Page/Guide/Post/AiTool/Category.
- Composite `(docId, status)`, `(categoryId, status)`, `(userId, lastReadAt)`.
- Search lives in Typesense, not Postgres FTS, but keep a `tsvector` fallback column on Page.

## Migrations

Prisma Migrate. Never edit applied migrations; always additive + backfill. See
`commands/release.md`.
