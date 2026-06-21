# 05 — API Contracts

> **Source of truth:** `.claude/project/api-contracts.md` (full endpoint list, schemas,
> conventions). This doc summarizes for product/stakeholder reference + OpenAPI plan.

## Conventions

- Base `/api`; versioned public API `/api/v1`. JSON. Zod-validated input (422 on failure).
- Errors: `{ error: { code, message, details? } }` + correct HTTP status.
- Cursor pagination `?cursor=&limit=` → `{ items, nextCursor }`.
- Auth via Auth.js session; signed tokens for downloads; HMAC for webhooks.
- Rate limited (Redis) → 429 + `Retry-After`.

## Surfaces

```mermaid
flowchart LR
  subgraph Public read /api/v1
    docs[/docs, /docs/:slug, /docs/:slug/pages/:p/]
    guides[/guides, /guides/:slug/]
    tools[/tools, /tools/:slug/]
    posts[/posts, /posts/:slug/]
    search[/search?q=&type=/]
    cats[/categories/]
  end
  subgraph User actions - Server Actions
    bm[toggleBookmark]
    rp[updateReadingProgress]
    dl[requestDownload]
    nl[subscribeNewsletter]
    cm[addComment / react]
  end
  subgraph Billing
    co[/billing/checkout/]
    po[/billing/portal/]
    wh[/webhooks/stripe/]
  end
  subgraph Admin - role>=EDITOR
    crud[CRUD docs/guides/tools/posts/categories/tags]
    pub[publish/reorder/media-upload]
    um[user mgmt - ADMIN]
  end
  subgraph Machine
    sm[/sitemap.xml/]
    rb[/robots.txt/]
    rss[/rss.xml/]
    llm[/llms.txt, /llms-full.txt/]
    mcp[/mcp.json/]
  end
```

## OpenAPI plan

Schemas defined in `packages/shared` (Zod) → generate OpenAPI 3.1 doc → served at
`/api/v1/openapi.json` + rendered docs page. Each endpoint has a Vitest contract test.
Breaking changes → new version path + deprecation window + changelog entry.

## Auth & entitlement gating (per request)

```mermaid
flowchart TD
  A[Request] --> B{Valid Zod input?}
  B -- no --> E422[422]
  B -- yes --> C{Authenticated?}
  C -- public read --> D{Premium content?}
  C -- mutation --> R{RBAC allows?}
  R -- no --> E403[403]
  R -- yes --> OK[Handle + AuditLog]
  D -- no --> OK
  D -- yes --> EN{Entitled?}
  EN -- no --> PV[Paywall preview / 402]
  EN -- yes --> OK
```
