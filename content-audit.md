# Content Audit — `Tutorials Database/`

> Generated from a deterministic scan (`scripts/content/ingest.mjs`). Re-run the script to
> refresh. Source numbers live in `content/_stats.json`. The source dataset is treated as
> **read-only**; nothing here modifies it.

## Headline numbers

| Metric                                                             | Value                                                             |
| ------------------------------------------------------------------ | ----------------------------------------------------------------- |
| Markdown documents                                                 | **1,144** (all registered)                                        |
| PDF files                                                          | **23**                                                            |
| Other real content (source code, Mermaid `.mmd`, images, diagrams) | ~197                                                              |
| Total source words (Markdown)                                      | **~780,000** (≈ 3,900 print pages)                                |
| Top-level collections with Markdown                                | **13**                                                            |
| PDF-only collections                                               | **2** (`Data Science MTech Projects`, `AI Tools and Agents List`) |
| Distinct tags derived                                              | **1,063**                                                         |
| Empty / stub docs (< 20 words)                                     | **138**                                                           |
| Duplicate-title groups (same title, different path)                | **15**                                                            |

> Note on scale: the folder also contains **~35,000 vendored files** inside `node_modules/`
> (e.g. `ai tools list/`, `claude mastery/examples/agent/`). These are **excluded** from
> ingestion via an ignore-list. Only authored content is registered.

## Per-collection breakdown

| Collection               | Docs | PDFs   | Nature                                                                                               |
| ------------------------ | ---- | ------ | ---------------------------------------------------------------------------------------------------- |
| System Design & LLD      | 353  | 0      | 50+ problems × aspect files (README, class/sequence diagram, api-design, db-design, capacity, notes) |
| AWS + MERN               | 224  | 0      | Numbered modules + real projects + source code                                                       |
| Automation Engineering   | 115  | 0      | Patterns, tools, projects (beginner→advanced)                                                        |
| Docker                   | 115  | 0      | 20 numbered modules + labs + cheatsheets + interview prep                                            |
| Claude Mastery           | 103  | 0      | Guides + example project scaffolds (`.claude/` command md)                                           |
| Database Engineering     | 74   | 0      | Course modules                                                                                       |
| Linux                    | 49   | 0      | Course modules                                                                                       |
| Backend Engineering      | 41   | 0      | Course modules                                                                                       |
| Building AI Agents       | 30   | 0      | Course + roadmap + production checklist                                                              |
| Frontier LLM Curriculum  | 21   | **21** | Markdown parts each mirrored by a `pdf/part-NN.pdf`                                                  |
| OpenClaw / Hermes        | 13   | 0      | Masterclass                                                                                          |
| AI Tools List            | 4    | 0      | Generated tool listings                                                                              |
| Coding Checklists        | 2    | 0      | Reference checklists                                                                                 |
| Data Science Projects    | 0    | 1      | PDF research report only                                                                             |
| AI Tools and Agents List | 0    | 1      | PDF database only                                                                                    |

## Content type distribution (auto-classified)

| Type          | Count | How detected                                      |
| ------------- | ----- | ------------------------------------------------- |
| documentation | 514   | default (course lesson/README)                    |
| reference     | 399   | interview prep, roadmaps, diagrams, api/db-design |
| tutorial      | 168   | labs, exercises, projects                         |
| cheatsheet    | 32    | `cheatsheet(s)` in path                           |
| guide         | 31    | `guide` in path                                   |

## Difficulty distribution

`beginner: 884 · intermediate: 61 · advanced: 199`

⚠️ **This signal is weak.** It is inferred from filename tokens and module numbering, so it
defaults to `beginner` for most files. **Recommendation:** treat difficulty as _provisional_
and let admins correct it (see `docs/admin-content-workflow.md`). It should not drive paywalls
or learning paths until reviewed.

## Findings & recommendations

### 1. Inconsistent folder naming (normalize on ingest, not at source)

Three conventions coexist:

- kebab-case: `docker-course`, `database-engineering-course`
- Title-Case-Hyphen: `AWS-MERN-Mastery`, `System-Design-lld-interview-prep`
- spaces: `claude mastery`, `ai tools list`, `coding checklist`

The ingest script already normalizes these to clean slugs + display names
(`COLLECTION_NAMES` map). **Do not rename the source folders** — keep the mapping in code.

### 2. Two folders describe the same domain

`ai tools list` (4 md) and `AI Tools and Agents List` (1 pdf) overlap. **Recommend** merging
them into a single "AI Tools" category at the product layer; keep sources separate.

### 3. 138 empty / stub documents

Mostly intentional placeholders (`aws-cli-examples.md`, some diagram stubs in System Design).
They are flagged `isEmpty: true` in `registry.json` and **excluded from search/SEO**.
**Recommend:** keep them unpublished; surface a "needs content" queue in the admin panel.

### 4. 15 duplicate-title groups

e.g. `Production Checklist`, `Resources`, `Learning Roadmap`, `Create API` appear in multiple
collections (legitimate — each course has its own). They are **not** byte-duplicates; slugs are
unique (namespaced by collection). No dedupe needed; just ensure titles render with their
category for disambiguation (the SEO manifest already appends `· {category}`).

### 5. Missing / thin topics (opportunities, not defects)

- **Kubernetes** is referenced (`docker-course/module-20-docker-and-kubernetes`) but has no
  standalone course — a natural next collection.
- **Frontend** depth is light relative to backend; MERN covers React inside AWS only.
- Intermediate-tier content is under-labelled (see difficulty caveat).

### 6. PDFs are mostly redundant exports

21 of 23 PDFs are 1:1 exports of the Frontier-LLM Markdown parts → serve Markdown as the page,
offer the PDF as a download. Only 2 PDFs are PDF-native (Data Science report, AI Tools DB). See
`docs/pdf-strategy.md`.

## Generated artifacts (all in `content/`)

`registry.json` · `categories.json` · `tags.json` · `courses.json` · `search-index.json` ·
`knowledge-graph.json` · `seo-manifest.json` · `_stats.json` · `ai/{llms.txt, llms-full.txt,
mcp.json, sitemap-content.xml}`

Regenerate with:

```bash
node scripts/content/ingest.mjs
node scripts/content/ai-discoverability.mjs
```
