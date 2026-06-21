# API Contracts

Surface = Next.js Route Handlers (`app/api/**`) + Server Actions. REST-ish, JSON, Zod-typed.
Shared request/response schemas live in `packages/shared`.

## Conventions

- Base path: `/api`. Versioned public API under `/api/v1`.
- Auth: session cookie (Auth.js) for app; signed tokens for downloads; HMAC for webhooks.
- Errors: `{ error: { code, message, details? } }` with proper HTTP status.
- Pagination: cursor-based `?cursor=&limit=` → `{ items, nextCursor }`.
- All inputs validated with Zod; reject with 422 on failure.
- Rate limits via Redis; return 429 + `Retry-After`.

## Public read endpoints (web)

| Method | Path                                      | Notes                                        |
| ------ | ----------------------------------------- | -------------------------------------------- |
| GET    | `/api/v1/docs`                            | list docs (filter category/tag, paginate)    |
| GET    | `/api/v1/docs/:slug`                      | doc with chapters/pages tree                 |
| GET    | `/api/v1/docs/:slug/pages/:pageSlug`      | single page (gated if premium)               |
| GET    | `/api/v1/guides` / `/api/v1/guides/:slug` | setup guides                                 |
| GET    | `/api/v1/tools`                           | AI tools directory (filter category/pricing) |
| GET    | `/api/v1/tools/:slug`                     | tool detail                                  |
| GET    | `/api/v1/posts` / `/api/v1/posts/:slug`   | blog                                         |
| GET    | `/api/v1/search?q=&type=`                 | proxied Typesense search                     |
| GET    | `/api/v1/categories`                      | category tree                                |

## Authed user actions (server actions preferred)

- `toggleBookmark(targetType, targetId)`
- `updateReadingProgress(pageId, percent)`
- `requestDownload(kind, targetId)` → returns signed S3 URL (entitlement-checked)
- `subscribeNewsletter(email)`
- `addComment(postId, body, parentId?)` / `react(postId, type)`

## Billing

| Method | Path                    | Notes                                           |
| ------ | ----------------------- | ----------------------------------------------- |
| POST   | `/api/billing/checkout` | create Stripe Checkout session (authed)         |
| POST   | `/api/billing/portal`   | Stripe billing portal session                   |
| POST   | `/api/webhooks/stripe`  | verify signature, sync Subscription/Entitlement |

## Admin (admin app, role ≥ EDITOR)

CRUD for `categories, docs, chapters, pages, guides, tools, posts, tags`; `publish/unpublish`,
`reorder`, `media upload (S3 presign)`, `user management (ADMIN only)`, `analytics read`.
Every mutation → `AuditLog`.

## Discovery / machine endpoints

| Path                                     | Purpose               |
| ---------------------------------------- | --------------------- |
| `/sitemap.xml`                           | all public URLs       |
| `/robots.txt`                            | crawl rules           |
| `/rss.xml`                               | blog + new docs feed  |
| `/llms.txt`, `/llms-full.txt`            | AI crawler summaries  |
| `/.well-known/mcp.json` (or `/mcp.json`) | MCP server descriptor |

## Contract testing

Each endpoint has: Zod schema in `packages/shared`, a Vitest contract test, and an entry in
the OpenAPI doc generated from schemas. Breaking changes require a version bump + entry in
`memory/changelog.md`.
