#!/usr/bin/env node
// Import the generated content registry into Postgres so the website renders it.
//
//   # one collection (recommended first):
//   cd packages/database && set -a && . ../../.env && set +a \
//     && pnpm exec tsx ../../scripts/content/import-to-db.mjs docker-course
//   # everything:
//   ... import-to-db.mjs --all
//
// Mapping:  collection → Category + Doc (the course)
//           module folder (module-NN-*) → Chapter (order from NN)
//           leaf .md lesson → Page (mdx read from the source file)
//
// Idempotent: re-importing a collection deletes its Doc first (cascades to chapters/pages)
// then recreates it, so the result is deterministic. `isEmpty` docs import as DRAFT.
//
// The source dataset (`Tutorials Database/`) is read only — never written.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { prisma } from '../../packages/database/src/index.ts'
import { humanize, slugify } from './lib/extract.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')

const args = process.argv.slice(2)
const ALL = args.includes('--all')
const targets = args.filter((a) => !a.startsWith('--'))
if (!ALL && targets.length === 0) {
  console.error('Usage: import-to-db.mjs <collection-folder> [more...] | --all')
  process.exit(1)
}

/** Chapter ordering: numbered modules first (by number), then named folders alphabetically. */
function chapterOrder(folder) {
  const m = folder.match(/(\d{1,3})/)
  return m ? Number(m[1]) : 900
}

/** Flatten a registry slug into a single URL segment unique within its Doc. */
function pageSlugWithin(collection, registrySlug) {
  const sub = registrySlug.replace(new RegExp(`^${collection}/?`), '')
  const flat = slugify(sub.replace(/\//g, '-'))
  return flat || 'index'
}

async function importCollection(registry, collection) {
  const docs = registry.documents.filter((d) => d.collection === collection)
  if (docs.length === 0) {
    console.warn(`  ⚠ no documents for "${collection}" — skipping`)
    return null
  }

  const display = docs[0].collectionName
  const categorySlug = slugify(display)
  const docSlug = categorySlug

  // 1) Category (upsert by slug)
  const category = await prisma.category.upsert({
    where: { slug: categorySlug },
    update: { name: display },
    create: { name: display, slug: categorySlug, description: `${display} — imported course.` },
  })

  // 2) Doc — clean slate for determinism (cascades to chapters + pages)
  await prisma.doc.deleteMany({ where: { slug: docSlug } })
  const doc = await prisma.doc.create({
    data: {
      title: display,
      slug: docSlug,
      summary: docs.find((d) => !d.module && !d.isEmpty)?.summary ?? `${display} course.`,
      categoryId: category.id,
      status: 'PUBLISHED',
      publishedAt: new Date(),
    },
  })

  // 3) Chapters from module folders
  const moduleFolders = [...new Set(docs.map((d) => d.module).filter(Boolean))].sort(
    (a, b) => chapterOrder(a) - chapterOrder(b) || a.localeCompare(b),
  )
  const chapterByFolder = new Map()
  for (const folder of moduleFolders) {
    const ch = await prisma.chapter.create({
      data: {
        docId: doc.id,
        title: humanize(folder),
        slug: slugify(folder),
        order: chapterOrder(folder),
      },
    })
    chapterByFolder.set(folder, ch.id)
  }

  // 4) Pages (read mdx from source); group ordering per chapter
  const orderCounters = new Map()
  const usedSlugs = new Set()
  let created = 0
  const sorted = [...docs].sort((a, b) =>
    a.slug.localeCompare(b.slug, undefined, { numeric: true }),
  )
  for (const d of sorted) {
    let pageSlug = pageSlugWithin(collection, d.slug)
    while (usedSlugs.has(pageSlug)) pageSlug = `${pageSlug}-2`
    usedSlugs.add(pageSlug)

    const mdx = await fs.readFile(path.join(ROOT, d.source), 'utf8').catch(() => '')
    const chapterId = d.module ? chapterByFolder.get(d.module) : null
    const bucket = d.module ?? '_root'
    const order = (orderCounters.get(bucket) ?? 0) + 1
    orderCounters.set(bucket, order)

    await prisma.page.create({
      data: {
        docId: doc.id,
        chapterId,
        title: d.title,
        slug: pageSlug,
        order,
        mdx: mdx || `# ${d.title}\n\n_Content pending._`,
        toc: d.headings.map((text) => ({ text })),
        readingTime: d.readingTime,
        difficulty: d.difficulty ? d.difficulty.toUpperCase() : null,
        status: d.isEmpty ? 'DRAFT' : 'PUBLISHED',
      },
    })
    created++
  }

  console.log(
    `  ✓ ${display}: 1 doc, ${moduleFolders.length} chapters, ${created} pages → /docs/${docSlug}`,
  )
  return { docSlug, pages: created }
}

async function main() {
  const registry = JSON.parse(
    await fs.readFile(path.join(ROOT, 'content', 'registry.json'), 'utf8'),
  )
  const collections = ALL ? [...new Set(registry.documents.map((d) => d.collection))] : targets

  console.log(`Importing ${collections.length} collection(s)…`)
  for (const c of collections) await importCollection(registry, c)

  const totals = {
    docs: await prisma.doc.count(),
    chapters: await prisma.chapter.count(),
    pages: await prisma.page.count(),
  }
  console.log('DB totals now:', totals)
  await prisma.$disconnect()
}

main().catch(async (e) => {
  console.error('Import failed:', e)
  await prisma.$disconnect()
  process.exit(1)
})
