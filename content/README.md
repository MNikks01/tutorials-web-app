# `content/` — Derived content index (generated, do not hand-edit)

Everything here is **generated** from `Tutorials Database/` (the read-only source dataset) by
`scripts/content/`. Re-create it any time:

```bash
node scripts/content/ingest.mjs              # registry + manifests + _stats
node scripts/content/ai-discoverability.mjs  # ai/ llms + mcp + sitemap
```

| File                     | What it is                                                                   |
| ------------------------ | ---------------------------------------------------------------------------- |
| `registry.json`          | Master record of every document (+ PDFs) with full metadata + `source` path  |
| `categories.json`        | One entry per collection: counts, type & difficulty mix                      |
| `tags.json`              | Tag → document ids (sorted by frequency)                                     |
| `courses.json`           | Course → module → lesson tree (navigation source of truth)                   |
| `search-index.json`      | Flat search records (title, summary, keywords, headings) — feed to Typesense |
| `knowledge-graph.json`   | Nodes + edges (sequential lessons + related-by-tag)                          |
| `seo-manifest.json`      | Per-document SEO metadata (title, description, keywords, canonical)          |
| `_stats.json`            | Audit numbers consumed by `content-audit.md`                                 |
| `ai/llms.txt`            | Concise llmstxt.org-style index                                              |
| `ai/llms-full.txt`       | Full corpus map with summaries                                               |
| `ai/mcp.json`            | MCP resource manifest                                                        |
| `ai/sitemap-content.xml` | `<url>` entries for every published doc                                      |

**Source of truth at runtime is Postgres** (see `docs/content-strategy.md`). These files are the
intermediate, regenerable index between the source files and the database/search/AI layers — so
they are safe to delete and rebuild, and should not be edited by hand.
