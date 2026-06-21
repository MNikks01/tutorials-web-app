# 09 — SEO Strategy

Goal: rank in Google **and** be discoverable by AI search. Server-first rendering makes every
public page crawlable.

## 1. Technical SEO

- **SSR/SSG + ISR** for all public content (docs, guides, tools, posts). No content hidden
  behind client-only rendering.
- **Per-route metadata** via `generateMetadata`: unique `<title>`, meta description, canonical
  URL, language, robots directives.
- **Canonical URLs** on every page; avoid duplicate-content penalties (one canonical per doc
  page; paginated/filtered views `noindex` or canonicalized).
- **Clean URL design:** `/docs/{doc}/{chapter}/{page}`, `/guides/{slug}`, `/tools/{slug}`,
  `/blog/{slug}`. Stable slugs; 301 redirects on changes.
- **Sitemap.xml** (auto-generated, segmented if large) + **robots.txt** with sitemap ref.
- **Performance is ranking:** Core Web Vitals budgets (LCP < 2.5s, CLS < 0.1, INP < 200ms) —
  see [14](./14-monitoring-strategy.md).
- **Mobile-first**, responsive, accessible (a11y correlates with SEO).

## 2. On-page

- One `<h1>`, semantic heading hierarchy, descriptive anchor text, internal linking between
  related docs/guides/posts, breadcrumbs (with BreadcrumbList schema).
- Image `alt` + `next/image` (sized, lazy, modern formats). Reading time + freshness signals.

## 3. Structured data (JSON-LD)

| Page             | Schema                                                       |
| ---------------- | ------------------------------------------------------------ |
| Doc / guide page | `TechArticle` / `HowTo` (guides with steps)                  |
| Blog post        | `Article` / `BlogPosting` + author + datePublished           |
| AI tool          | `SoftwareApplication` (offers, category)                     |
| Listing          | `ItemList`                                                   |
| All              | `BreadcrumbList`, `Organization`, `WebSite` + `SearchAction` |

## 4. Social

Open Graph + Twitter Cards on every page (title, description, image). Auto-generated OG
images per content type (dynamic `opengraph-image` routes).

## 5. Content/SEO ops

Keyword-informed taxonomy (see [11](./11-content-strategy.md)); pillar docs + supporting
guides interlinked; update cadence for freshness; 404 monitoring + redirect hygiene; RSS for
distribution.

## 6. Measurement

Google Search Console (coverage, queries, CWV), PostHog (organic landing → conversion),
periodic Lighthouse CI. Track impressions, CTR, average position, indexed pages.

## 7. AI search

Covered in [10 — AI Discoverability](./10-ai-discoverability.md): llms.txt, llms-full.txt,
mcp.json, clean semantic HTML, structured data — so Claude/ChatGPT/Gemini/Perplexity/Grok can
cite DocsHub.
