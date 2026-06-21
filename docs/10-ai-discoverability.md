# 10 — AI Discoverability

Make DocsHub a first-class citizen for AI assistants and AI search engines
(Claude, ChatGPT, Gemini, Perplexity, Grok).

## 1. Machine-readable endpoints

| Path                                      | Purpose                                                                           | Generation                                            |
| ----------------------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------------- |
| `/llms.txt`                               | Concise, curated map of the site for LLMs: what DocsHub is + key sections + links | Built from published taxonomy; regenerated on publish |
| `/llms-full.txt`                          | Full plain-text/markdown corpus of public docs for ingestion                      | Background job on publish; segmented if large         |
| `/mcp.json` (and `/.well-known/mcp.json`) | MCP server descriptor: tools/resources exposing search + doc retrieval            | Static + dynamic capability list                      |
| `/sitemap.xml`                            | All public URLs                                                                   | Auto                                                  |
| `/robots.txt`                             | Crawl rules; allows AI crawlers; points to sitemap + llms.txt                     | Auto                                                  |
| `/rss.xml`                                | Blog + newest docs feed                                                           | Auto                                                  |

## 2. llms.txt format (example)

```
# DocsHub
> Documentation & knowledge platform: technical docs, setup guides, an AI-tools
> directory, and a blog. Reading-first, free + premium.

## Documentation
- [Docker](/docs/docker): containers, images, compose
- [Kubernetes](/docs/kubernetes): orchestration
- [React](/docs/react), [Next.js](/docs/nextjs), [TypeScript](/docs/typescript)

## Setup Guides
- [Install Docker](/guides/install-docker)
- [Setup Claude Code](/guides/setup-claude-code)

## AI Tools Directory
- [/tools](/tools): categorized directory with pricing + latest models

## Blog
- [/blog](/blog): technical articles and reviews

## Policies
- Premium content requires subscription; public docs are freely readable.
```

## 3. MCP server (mcp.json)

Expose read tools so assistants can query DocsHub directly:

- `search_docs(query, type?)` → ranked results (proxied Typesense).
- `get_page(slug)` → page markdown + metadata (public/free only).
- `list_tools(category?, pricing?)` → AI-tools directory entries.
  Resources: published doc pages as MCP resources. Auth: public scope; rate-limited.

## 4. Content shaped for AI

- Clean semantic HTML (real headings, lists, code blocks) — easy to parse + quote.
- Self-contained pages with summaries; canonical URLs for accurate citation.
- Structured data (JSON-LD) reinforces meaning (see [09](./09-seo-strategy.md)).
- Stable slugs + redirects so cited links don't rot.

## 5. Governance

Premium/private content is **excluded** from llms-full.txt and MCP resources. Regeneration is
a background job triggered on publish/unpublish (see `.claude/commands/publish.md`). Monitor
AI-crawler traffic + referral conversions in PostHog.
