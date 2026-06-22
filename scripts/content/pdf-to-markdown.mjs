#!/usr/bin/env node
// Convert the PDF-native reports (those with NO markdown twin) into Markdown so they become
// first-class, readable, searchable pages — while the original PDF stays downloadable.
//
//   cd packages/database && set -a && . ../../.env && set +a \
//     && pnpm exec tsx ../../scripts/content/pdf-to-markdown.mjs
//   # or:  pnpm content:pdf-to-md
//
// Writes derived Markdown to content/converted/<slug>.md and upserts a single-page Doc per
// report so it shows under /docs. Source PDFs in `Tutorials Database/` are read-only.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { PDFParse } from 'pdf-parse'
import { prisma } from '../../packages/database/src/index.ts'
import { slugify } from './lib/extract.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const OUT_DIR = path.join(ROOT, 'content', 'converted')

/** Turn extracted PDF text into lightly-structured Markdown. */
function toMarkdown(title, text) {
  const body = text
    .replace(/\r/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .split('\n\n')
    .map((p) => p.trim())
    .filter(Boolean)
    .join('\n\n')
  return `# ${title}\n\n> Converted from PDF. The original is available as a download.\n\n${body}\n`
}

async function main() {
  const registry = JSON.parse(
    await fs.readFile(path.join(ROOT, 'content', 'registry.json'), 'utf8'),
  )
  // "native" = a PDF whose collection has no markdown docs (so no course page exists yet)
  const mdCollections = new Set(registry.documents.map((d) => d.collection))
  const native = (registry.pdfs ?? []).filter((p) => !mdCollections.has(p.collection))
  if (native.length === 0) {
    console.log('No PDF-native reports to convert.')
    return
  }

  await fs.mkdir(OUT_DIR, { recursive: true })

  for (const pdf of native) {
    const buffer = await fs.readFile(path.join(ROOT, pdf.source))
    const parsed = await new PDFParse({ data: buffer }).getText()
    const md = toMarkdown(pdf.title, parsed.text)
    const slug = slugify(pdf.collectionName)
    await fs.writeFile(path.join(OUT_DIR, `${slug}.md`), md, 'utf8')

    // Upsert Category + single-page Doc so the report is readable on the site.
    const category = await prisma.category.upsert({
      where: { slug },
      update: { name: pdf.collectionName },
      create: { name: pdf.collectionName, slug, description: `${pdf.collectionName} — reports.` },
    })
    const doc = await prisma.doc.upsert({
      where: { slug },
      update: { title: pdf.collectionName, status: 'PUBLISHED', publishedAt: new Date() },
      create: {
        title: pdf.collectionName,
        slug,
        summary: pdf.title,
        categoryId: category.id,
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
    })
    await prisma.page.upsert({
      where: { docId_slug: { docId: doc.id, slug: 'report' } },
      update: { title: pdf.title, mdx: md, status: 'PUBLISHED' },
      create: {
        docId: doc.id,
        title: pdf.title,
        slug: 'report',
        order: 1,
        mdx: md,
        readingTime: Math.max(1, Math.round(parsed.text.split(/\s+/).length / 200)),
        status: 'PUBLISHED',
      },
    })
    console.log(
      `  ✓ ${pdf.title} → content/converted/${slug}.md + /docs/${slug}/report (${parsed.total}p)`,
    )
  }

  console.log(`✅ Converted ${native.length} PDF report(s).`)
}

main()
  .catch((e) => {
    console.error('PDF→Markdown failed:', e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
