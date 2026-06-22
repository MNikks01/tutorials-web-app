# Admin Content Workflow

> How `apps/admin` manages the canonical content (DB), with `Tutorials Database/` as the
> re-importable origin. Companion to `docs/content-strategy.md`.

## Principles

1. **DB is canonical at runtime.** Admins author against Postgres, not files.
2. **Source is read-only.** `Tutorials Database/` is never edited by the app; it's an import
   origin only.
3. **Imports are idempotent and non-destructive.** Re-running the importer must not clobber
   admin edits — match on `source`, skip records whose `contentHash` is unchanged or that are
   flagged `adminEdited`.
4. **Derived indexes are rebuilt, never hand-edited** (`content/*.json`, Typesense, `llms.txt`).

## The import pipeline (next PR — `scripts/content/import-to-db.mjs`)

```
Tutorials Database/  ──ingest.mjs──▶  content/registry.json  ──import-to-db──▶  Postgres
                                                                     │
                                                          (upsert Category/Doc/Chapter/Page/Guide)
                                                                     │
                                                          rebuild Typesense + llms.txt + sitemap
```

Importer rules:

- Upsert `Category` per collection (slug from `categories.json`).
- Upsert `Chapter` per module folder (`order` from the `NN` prefix).
- Upsert `Page` per leaf doc; set `mdx`, `title`, `slug`, `readingTime`, `contentHash`.
- Records flagged `isEmpty` import as **DRAFT** (unpublished), surfaced in a "needs content"
  queue.
- Store `source` + `contentHash` on each record so re-imports diff cleanly.

## Admin panel capabilities to build

The dashboard already scaffolds `docs`, `posts`, `tools`, `media`, `users`, `analytics`
(`apps/admin/app/(dashboard)/`). Extend with:

| Capability                                 | UI                                                                                                 | Backend                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| **Upload Markdown**                        | drop `.md` → preview parsed metadata (reuse `lib/extract.mjs`) → confirm                           | server action: create `Page`/`Guide`, RBAC `EDITOR+` |
| **Upload PDF**                             | drop `.pdf` → choose: download-asset or convert-to-page                                            | S3 put + `Download` row (signed URLs)                |
| **Edit metadata**                          | form: title, slug, category, **difficulty (correct the weak auto value)**, tags, premium flag, SEO | validated server action (Zod), `AuditLog` entry      |
| **Create / reorder categories & chapters** | tree editor                                                                                        | `Category`/`Chapter` CRUD with `order`               |
| **Publish / unpublish**                    | status toggle `DRAFT ↔ PUBLISHED`                                                                  | `ContentStatus`; only `PUBLISHED` hits search/SEO    |
| **Bulk import**                            | "Import from registry" → preview diff (new / changed / unchanged) → apply                          | runs importer in dry-run then commit                 |
| **Regenerate search index**                | button + last-run timestamp                                                                        | enqueue BullMQ job → re-ingest + reindex Typesense   |

## Guardrails (per `.claude/CLAUDE.md`)

- **RBAC on every mutation** — `EDITOR`/`ADMIN` only; the admin app already gates on role.
- **Validate at the edge** with Zod; no untyped boundaries.
- **`AuditLog`** every create/update/delete/publish.
- **Never trust uploaded Markdown** — sanitize on render (the existing `MarkdownContent`
  pipeline does not execute HTML; keep it that way).
- **Signed URLs** for all downloads; gate by entitlement.

## Operational runbook

1. Drop new/updated files into `Tutorials Database/`.
2. `node scripts/content/ingest.mjs` → review `content-audit.md` diff.
3. Admin → **Bulk import** → preview diff → apply (skips admin-edited).
4. Admin → **Regenerate search index**.
5. `node scripts/content/ai-discoverability.mjs` (or the equivalent job) to refresh AI files.
