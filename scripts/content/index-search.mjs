#!/usr/bin/env node
// Push published DB content into Typesense so site search returns the imported courses.
//
//   cd packages/database && set -a && . ../../.env && set +a \
//     && pnpm exec tsx ../../scripts/content/index-search.mjs
//   # or, from repo root:  pnpm content:search-index
//
// No-op (with a warning) when Typesense isn't configured — the app then falls back to the
// Postgres `contains` search automatically (see apps/web/lib/search.ts).

import { prisma } from '../../packages/database/src/index.ts'
import { indexDocuments, isSearchEnabled } from '../../packages/content/src/index.ts'

const BODY_CAP = 4000 // chars per doc — enough for relevance, keeps the index lean

async function main() {
  if (!isSearchEnabled()) {
    console.warn('⚠ Typesense not configured (TYPESENSE_HOST/API_KEY). Nothing to index;')
    console.warn('  search will use the Postgres fallback. Skipping.')
    return
  }

  const [pages, guides, tools, posts] = await Promise.all([
    prisma.page.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: {
        id: true,
        title: true,
        mdx: true,
        slug: true,
        difficulty: true,
        doc: { select: { slug: true, title: true } },
      },
    }),
    prisma.guide.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, title: true, mdx: true, slug: true, difficulty: true },
    }),
    prisma.aiTool.findMany({
      where: { status: 'PUBLISHED' },
      select: { id: true, name: true, description: true, slug: true, category: true },
    }),
    prisma.post.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: { id: true, title: true, mdx: true, slug: true },
    }),
  ])

  const docs = [
    ...pages.map((p) => ({
      id: `page-${p.id}`,
      type: 'page',
      title: p.title,
      body: p.mdx.slice(0, BODY_CAP),
      url: `/docs/${p.doc.slug}/${p.slug}`,
      category: p.doc.title,
      difficulty: p.difficulty ? p.difficulty.toLowerCase() : undefined,
    })),
    ...guides.map((g) => ({
      id: `guide-${g.id}`,
      type: 'guide',
      title: g.title,
      body: g.mdx.slice(0, BODY_CAP),
      url: `/guides/${g.slug}`,
      difficulty: g.difficulty ? g.difficulty.toLowerCase() : undefined,
    })),
    ...tools.map((t) => ({
      id: `tool-${t.id}`,
      type: 'tool',
      title: t.name,
      body: t.description,
      url: `/tools/${t.slug}`,
      category: t.category,
    })),
    ...posts.map((p) => ({
      id: `post-${p.id}`,
      type: 'post',
      title: p.title,
      body: p.mdx.slice(0, BODY_CAP),
      url: `/blog/${p.slug}`,
    })),
  ]

  // import in batches to avoid oversized payloads
  const BATCH = 200
  for (let i = 0; i < docs.length; i += BATCH) {
    await indexDocuments(docs.slice(i, i + BATCH))
    process.stdout.write(`\r  indexed ${Math.min(i + BATCH, docs.length)}/${docs.length}`)
  }
  process.stdout.write('\n')
  console.log(
    `✅ Indexed ${docs.length} documents (pages ${pages.length}, guides ${guides.length}, tools ${tools.length}, posts ${posts.length})`,
  )
}

main()
  .catch((e) => {
    console.error('Search indexing failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
