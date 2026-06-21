# 11 — Content Strategy

## 1. Taxonomy

- **Categories** (nestable): e.g. _Containers & Orchestration_ (Docker, Kubernetes), _AI Tools
  & Agents_ (Claude, Cursor, Windsurf, OpenAI, Gemini), _Web_ (React, Next.js, TypeScript,
  Node.js), _Data_ (MongoDB, PostgreSQL), _Cloud & DevOps_ (AWS, Terraform, GitHub Actions).
- **Tags** cut across categories (e.g. `cli`, `auth`, `mcp`, `beginner`).
- **Content types:** Documentation (Doc→Chapter→Page), Setup Guides, AI Tools, Blog.

## 2. Voice & tone

Calm, clear, confident, second person ("you"), active voice. Short sentences. Define jargon on
first use. Task-oriented. No hype, no filler. Consistent terminology (maintain a **glossary**).

## 3. Page templates

- **Doc page:** intro (what + why) → prerequisites → concepts → steps/examples → next steps.
- **Setup guide:** goal → prerequisites → numbered `<Steps>` → verification → troubleshooting.
- **AI tool entry:** summary, category, pricing, latest model + release date, features, link.
- **Blog post:** hook → context → body → takeaway → related.
  All require complete frontmatter (title, slug, summary, category, tags, isPremium, SEO).

## 4. MDX components

`<Callout type>`, `<Tabs>`, `<Steps>`, `<CodeBlock lang>`, `<Collapsible>`, image with alt.
Code samples must run; commands copy-paste correct.

## 5. Lifecycle

`DRAFT → IN_REVIEW → PUBLISHED → ARCHIVED` (see `.claude/commands/publish.md`). Editorial
review checks accuracy, style, a11y, premium gating, SEO before publish.

## 6. Free vs premium

- **Free:** core documentation pages, guides, tools directory, blog (drives SEO/AI traffic +
  newsletter).
- **Premium:** in-depth/advanced pages, full downloads (doc/category/PDF/offline), ad-free.
  Premium body never shipped to non-entitled users (paywall preview only).

## 7. Freshness & quality

Review cadence per category (esp. fast-moving AI tools — track latest model/release date).
Broken-link + outdated-sample checks in CI. Each page shows last-updated + reading time.

## 8. Production model

Admin/editor authoring; optional AI-assisted drafts (flagged `isAiGenerated`) always
human-reviewed. Seed launch content covers top categories (Docker, K8s, React, Next.js,
Claude, AWS) + 10–15 setup guides + initial AI-tools directory.

## 9. SEO/AI alignment

Pillar docs + supporting guides interlinked; taxonomy informed by search demand; content
shaped for AI ingestion (see [09](./09-seo-strategy.md), [10](./10-ai-discoverability.md)).
