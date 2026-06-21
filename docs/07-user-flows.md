# 07 — User Flows

Key journeys for the personas in the [PRD](./01-product-requirements.md).

## 7.1 Discover → read → continue

```mermaid
flowchart TD
  A[Land via search/AI/social] --> B[Landing or doc page]
  B --> C{Find content}
  C -- browse --> D[Category → Doc → Chapter → Page]
  C -- search --> E[Search results] --> D
  D --> F[Read page: TOC, progress, copy-code]
  F --> G{Action}
  G -- next --> F
  G -- bookmark --> H[Saved to profile]
  G -- leave --> I[Reading progress stored]
  I --> J[Return → Continue reading]
```

## 7.2 Sign up / sign in

```mermaid
flowchart TD
  A[Click Sign in] --> B{Method}
  B -- Email --> C[Magic link via Resend] --> F[Session created]
  B -- Google --> D[Google OAuth] --> F
  B -- GitHub --> E[GitHub OAuth] --> F
  F --> G[Role=USER, profile created] --> H[Return to prior page]
```

## 7.3 Free → paywall → subscribe

```mermaid
flowchart TD
  A[Open premium content / bundle download] --> B{Entitled?}
  B -- yes --> Z[Access granted]
  B -- no --> C[Paywall preview + benefits]
  C --> D[Choose plan → Stripe Checkout]
  D --> E[Payment] --> F[Webhook updates Entitlement]
  F --> G[Ads off, premium unlocked] --> Z
```

## 7.4 Download (free vs paid)

```mermaid
flowchart TD
  A[Click download] --> B{Scope}
  B -- single page --> C{Logged in?}
  C -- yes/no --> P[Allowed - free] --> Q[Serve page file]
  B -- doc/category/bundle/offline --> D{Entitled subscriber?}
  D -- no --> R[Upgrade CTA]
  D -- yes --> E[Enqueue job → PDF/ZIP → S3] --> F[Signed URL + AuditLog]
```

## 7.5 Admin author → publish

```mermaid
flowchart TD
  A[Admin: New content] --> B[Write MDX + frontmatter]
  B --> C[Preview both themes]
  C --> D[Move to IN_REVIEW]
  D --> E{Editor approves?}
  E -- no --> B
  E -- yes --> F[Publish]
  F --> G[Reindex + sitemap/RSS/llms regen + cache bust + AuditLog]
  G --> H[Live + discoverable]
```

## 7.6 Newsletter capture

```mermaid
flowchart LR
  A[Footer / inline CTA] --> B[Enter email - Zod validated]
  B --> C[Double opt-in via Resend]
  C --> D[Confirmed subscriber] --> E[Drip + broadcasts]
```
