# Content Strategy — Source of Truth for DocsHub

> Decision record. Companion to `content-audit.md`, `docs/pdf-strategy.md`, and
> `docs/admin-content-workflow.md`. Aligns with the Prisma schema in
> `packages/database/prisma/schema.prisma` (`Doc → Chapter → Page`, `Guide`, `Category`).

## The question

The `Tutorials Database/` dataset (1,144 Markdown docs, 23 PDFs, ~780k words) must become the
platform's canonical knowledge source. Four candidate architectures:

| Option                        | Source of truth                                                                             | Pros                                                      | Cons                                                                                                           |
| ----------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| **A. Raw Markdown files**     | files on disk / git                                                                         | simplest; git history; zero migration                     | no RBAC/paywall/versioning; search needs a separate index; can't edit in-app; doesn't scale to admin authoring |
| **B. Convert all to MDX**     | `.mdx` in repo                                                                              | components in content; build-time typing                  | still file-bound; admin can't author; merge conflicts at 10k docs; heavy builds                                |
| **C. Everything in Postgres** | DB records                                                                                  | RBAC, paywall, search, versioning, admin CRUD; one source | loses git authoring; large one-time import; binary/diagram handling                                            |
| **D. Hybrid (chosen)**        | **DB is canonical; files are an import source; `content/` manifests are the derived index** | best of both; incremental; matches existing schema        | needs an ingestion pipeline (built) + an importer (scoped)                                                     |

## Decision: **Option D — Hybrid**, DB-canonical

**Why.** DocsHub is a _product_, not a static site (per `.claude/CLAUDE.md`). The features that
define it — RBAC on mutations, premium gating (`canReadPremium`), per-page downloads, PDF
bundles, reading progress, comments, Typesense search, admin authoring — all require
**queryable records with identity and state**. Files alone (A/B) cannot express "this page is
premium," "this user read 60%," or "publish this." So the **database is the source of truth at
runtime**.

But the 1,144 files are valuable authored assets with git history. So:

- `Tutorials Database/` stays **read-only**, the **origin** of content (re-importable).
- `scripts/content/ingest.mjs` produces **derived manifests** in `content/` (registry, search
  index, graph, SEO, AI files) — deterministic, regenerable, never hand-edited.
- An **importer** maps the registry → Prisma records (`Category`, `Doc`, `Chapter`, `Page`,
  `Guide`). After import, **admins author in the DB**; re-imports are opt-in per document
  (don't clobber edited records — match on a stable `source` key + content hash).

```
Tutorials Database/  ──ingest.mjs──▶  content/*.json  ──importer──▶  Postgres (canonical)
   (read-only origin)                 (derived index)                 (runtime + admin CRUD)
                                            │
                                            └──▶ Typesense / llms.txt / sitemap (rebuilt from DB or manifest)
```

## Mapping to the existing schema

| Source concept                         | Schema target                             | Notes                                                           |
| -------------------------------------- | ----------------------------------------- | --------------------------------------------------------------- |
| Collection (e.g. `docker-course`)      | `Category` (or `Doc` for a single course) | `COLLECTION_NAMES` → `name`; slug already normalized            |
| Module folder (`module-08-networking`) | `Chapter`                                 | `order` from the `NN` prefix                                    |
| Leaf `.md` (README/lesson)             | `Page`                                    | `mdx` = file body; `readingTime`, `slug`, `title` from registry |
| Standalone guides                      | `Guide`                                   | `summary`, `difficulty`, `mdx`, `steps`                         |
| AI tool listings                       | `AiTool`                                  | from `ai tools list` + the AI Tools PDF                         |
| PDF                                    | `Download` asset (S3)                     | see `docs/pdf-strategy.md`                                      |

System Design's per-problem aspect files (`class-diagram`, `api-design`, …) map to **Pages
under a Chapter per problem** — they're already siblings in the registry.

## What is built vs. next

**Built now (this PR):**

- Deterministic ingestion (`scripts/content/ingest.mjs` + `lib/extract.mjs`) — metadata, slugs,
  categories, tags, reading time, types, difficulty.
- All 7 manifest deliverables + audit stats + AI-discoverability artifacts.

**Next (separate, reviewable PR):**

- `scripts/content/import-to-db.mjs` — idempotent upsert of `content/registry.json` into Prisma
  (match on `source`, skip admin-edited records via a `contentHash`). Outlined in
  `docs/admin-content-workflow.md`.
- Wire `apps/web` doc routes + `/llms.txt` + `sitemap.ts` to read DB (or the manifest as a
  fallback) instead of the seed.
- Typesense indexer fed from the same registry.

## Rendering

Store Markdown in `Page.mdx`; render with the existing `MarkdownContent` component
(`react-markdown` + `rehype-highlight` + `rehype-slug`, already used by docs/guides). Promote to
true MDX only where interactive components are needed — not required for this corpus.

## Scaling roadmap: 100 → 1,000 → 10,000+ documents

The architecture is the same at every tier (DB-canonical, derived indexes); what changes is
_where the work runs_ and _how aggressively you cache_.

### ~100 docs (today's seed / early)

- Postgres + Prisma is plenty; `dynamic` rendering is fine.
- Search: Postgres `ILIKE` / `tsvector` is enough — Typesense optional.
- Build the registry/manifests from files; import to DB on deploy.

### ~1,000 docs (this dataset)

- **Render:** statically generate doc pages (`generateStaticParams` from the registry) + ISR;
  stop using `force-dynamic` for public reads.
- **Search:** move to **Typesense** (already in the stack); index from `search-index.json` /
  DB. Don't ship the 1.5 MB index to the client.
- **Navigation:** drive trees from `courses.json` / DB, not filesystem walks at request time.
- **Downloads/PDF:** S3 + signed URLs; premium bundles per category.
- **AI:** serve `/llms.txt` (concise) from the registry; keep `llms-full.txt` as a static asset.

### 10,000+ docs (scale-out)

- **Ingestion** becomes incremental: hash per file, only re-process changed docs (the importer's
  `contentHash` enables this). Run as a **BullMQ job**, not inline.
- **Search** is Typesense/managed only; never DB `LIKE`. Add typo-tolerance, faceting by
  category/difficulty/type (facets already emitted in `categories.json`).
- **Rendering:** on-demand ISR + CDN; precompute TOC/related at write time, store on the record
  (don't compute per request). Knowledge-graph edges precomputed and capped (already done).
- **Manifests** get **sharded** (per-collection registry files) so no single JSON balloons; the
  current single-file `registry.json` (~2 MB at 1k docs) would be split by category.
- **Media/PDF** entirely in S3 + CDN; DB stores only metadata + keys.
- **AI discoverability** generated by a scheduled job; `mcp.json` paginated or served via an MCP
  server endpoint rather than one large file.
- **Quality gates:** the `isEmpty`, duplicate-title, and difficulty-confidence checks from the
  audit become CI/job assertions so the corpus stays clean as it grows.

**Invariant across all tiers:** source files are the _origin_, Postgres is the _truth_,
`content/*.json` is the _derived index_, and search/SEO/AI artifacts are _rebuilt, never
hand-edited_.
