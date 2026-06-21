# Command: Publish (Content)

Workflow for publishing platform content (docs, guides, AI tools, blog posts). Admin app,
role ≥ EDITOR.

## Lifecycle

`DRAFT → IN_REVIEW → PUBLISHED → (ARCHIVED)`

## Steps

1. **Author** in admin (MDX editor). Fill frontmatter: title, slug, summary, category, tags,
   `isPremium`, SEO (title/description/OG). Follow `prompts/write-docs.md`.
2. **Preview** — render in both themes; check TOC, code samples, links, images (alt text).
3. **Review** — editor checks accuracy, style, a11y, premium gating. Move to `IN_REVIEW`.
4. **Publish** — sets `status=PUBLISHED`, `publishedAt`, and triggers:
   - Search reindex (Typesense) for the entity.
   - Sitemap.xml + RSS + `llms.txt`/`llms-full.txt` regeneration (background job).
   - Cache invalidation (`revalidateTag` for the doc/category/listing).
   - `AuditLog` entry (actor, entity, action).
5. **Verify live** — public URL renders, indexed in search, appears in sitemap/RSS, structured
   data valid (JSON-LD), OG preview correct.

## Premium gating

`isPremium` content: full body served only to entitled users; others see a paywall preview +
upgrade CTA. Never ship premium body in the initial HTML for non-entitled users.

## Unpublish / archive

Set `ARCHIVED`; remove from search index, sitemap, RSS; add redirect if URL retired; audit-log.
