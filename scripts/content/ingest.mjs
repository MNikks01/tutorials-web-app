#!/usr/bin/env node
// DocsHub content ingestion.
//
// Walks `Tutorials Database/` (the canonical, read-only source dataset) and generates the
// derived content registry + search/SEO/graph manifests into `content/`. The source files
// are NEVER modified. Re-run any time the dataset changes:
//
//   node scripts/content/ingest.mjs
//
// Output (all under content/):
//   registry.json        every document with full metadata
//   categories.json      one entry per collection (counts, types, difficulty mix)
//   tags.json            tag → document ids
//   courses.json         course → module → lesson tree (navigation source of truth)
//   search-index.json    flat search records (title, summary, keywords, headings)
//   knowledge-graph.json nodes + edges (sequential + related-by-tag)
//   seo-manifest.json    per-document SEO metadata
//   _stats.json          audit numbers (consumed by docs/content-audit.md)

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  IGNORED_DIRS,
  slugify,
  humanize,
  extractTitle,
  extractHeadings,
  extractSummary,
  wordCount,
  readingTimeMinutes,
  detectType,
  detectDifficulty,
  deriveTags,
} from './lib/extract.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const SOURCE_DIR = path.join(ROOT, 'Tutorials Database')
const OUT_DIR = path.join(ROOT, 'content')
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://docshub.local'

const MD_EXT = new Set(['.md', '.markdown', '.mdx'])

/** Friendly display names for the raw top-level folder names. */
const COLLECTION_NAMES = {
  'docker-course': 'Docker',
  'linux-course': 'Linux',
  'database-engineering-course': 'Database Engineering',
  'automation-engineering': 'Automation Engineering',
  'Backend-Engineering-Mastery': 'Backend Engineering',
  'AWS-MERN-Mastery': 'AWS + MERN',
  'System-Design-lld-interview-prep': 'System Design & LLD',
  'claude mastery': 'Claude Mastery',
  'How-to-build-AI-Agents-AI-Agents-Course': 'Building AI Agents',
  'LLMs-and-Models-frontier-llm-curriculum': 'Frontier LLM Curriculum',
  'OpenClaw-Hermes-Masterclass': 'OpenClaw / Hermes',
  'AI Tools and Agents List': 'AI Tools & Agents',
  'ai tools list': 'AI Tools List',
  'coding checklist': 'Coding Checklists',
  'Data Science MTech Projects': 'Data Science Projects',
}

async function walk(dir, acc = []) {
  let entries
  try {
    entries = await fs.readdir(dir, { withFileTypes: true })
  } catch {
    return acc
  }
  for (const e of entries) {
    if (e.name === '.DS_Store') continue
    const full = path.join(dir, e.name)
    if (e.isDirectory()) {
      if (IGNORED_DIRS.has(e.name)) continue
      await walk(full, acc)
    } else if (e.isFile()) {
      acc.push(full)
    }
  }
  return acc
}

function collectionOf(relPath) {
  return relPath.split('/')[0]
}

/** A document slug like "docker/networking/load-balancing" (README collapses to its folder). */
function buildSlug(relParts) {
  const parts = [...relParts]
  const last = parts[parts.length - 1]
  const baseNoExt = last.replace(/\.[a-z0-9]+$/i, '')
  if (/^readme$/i.test(baseNoExt) || /^index$/i.test(baseNoExt)) {
    parts.pop() // README represents its parent folder
  } else {
    parts[parts.length - 1] = baseNoExt
  }
  return parts
    .map((p) => slugify(p))
    .filter(Boolean)
    .join('/')
}

async function main() {
  const started = Date.now()
  const all = await walk(SOURCE_DIR)
  const rel = (f) => path.relative(SOURCE_DIR, f).split(path.sep).join('/')

  const mdFiles = all.filter((f) => MD_EXT.has(path.extname(f).toLowerCase()))
  const pdfFiles = all.filter((f) => path.extname(f).toLowerCase() === '.pdf')

  const registry = []
  const slugSeen = new Map()

  for (const file of mdFiles) {
    const relPath = rel(file)
    const relParts = relPath.split('/')
    const collection = collectionOf(relPath)
    const raw = await fs.readFile(file, 'utf8').catch(() => '')
    const headings = extractHeadings(raw)
    const h1 = extractTitle(raw)
    const baseName = relParts[relParts.length - 1]
    const isReadme = /^readme\.[a-z]+$/i.test(baseName)
    const title =
      h1 ?? (isReadme ? humanize(relParts[relParts.length - 2] ?? collection) : humanize(baseName))

    let slug = buildSlug(relParts) || slugify(collection)
    // de-dupe slugs deterministically
    if (slugSeen.has(slug)) {
      const n = slugSeen.get(slug) + 1
      slugSeen.set(slug, n)
      slug = `${slug}-${n}`
    } else {
      slugSeen.set(slug, 1)
    }

    const words = wordCount(raw)
    const tags = deriveTags(relPath, headings)
    const module = relParts.length > 2 ? relParts[1] : null

    registry.push({
      id: slug.replace(/\//g, '-'),
      title,
      slug,
      collection,
      collectionName: COLLECTION_NAMES[collection] ?? humanize(collection),
      module,
      type: detectType(relPath),
      difficulty: detectDifficulty(relPath),
      format: 'markdown',
      tags,
      headings: headings.map((h) => h.text),
      summary: extractSummary(raw),
      wordCount: words,
      readingTime: readingTimeMinutes(words),
      source: `Tutorials Database/${relPath}`,
      isEmpty: words < 20,
    })
  }

  // ── PDFs: registered as downloadable assets (no text extraction; most mirror markdown) ──
  const pdfAssets = pdfFiles.map((file) => {
    const relPath = rel(file)
    const relParts = relPath.split('/')
    const collection = collectionOf(relPath)
    const base = relParts[relParts.length - 1]
    return {
      id: `pdf-${slugify(relPath)}`,
      title: humanize(base),
      slug: buildSlug(relParts),
      collection,
      collectionName: COLLECTION_NAMES[collection] ?? humanize(collection),
      type: 'download',
      format: 'pdf',
      source: `Tutorials Database/${relPath}`,
    }
  })

  // ── categories.json ──
  const byCollection = new Map()
  for (const d of registry) {
    if (!byCollection.has(d.collection)) byCollection.set(d.collection, [])
    byCollection.get(d.collection).push(d)
  }
  const categories = [...byCollection.entries()].map(([collection, docs], i) => {
    const typeMix = {}
    const diffMix = {}
    for (const d of docs) {
      typeMix[d.type] = (typeMix[d.type] ?? 0) + 1
      diffMix[d.difficulty] = (diffMix[d.difficulty] ?? 0) + 1
    }
    return {
      slug: slugify(COLLECTION_NAMES[collection] ?? collection),
      name: COLLECTION_NAMES[collection] ?? humanize(collection),
      sourceFolder: collection,
      order: i + 1,
      documentCount: docs.length,
      pdfCount: pdfAssets.filter((p) => p.collection === collection).length,
      types: typeMix,
      difficulty: diffMix,
    }
  })

  // ── tags.json ──
  const tagMap = new Map()
  for (const d of registry) {
    for (const t of d.tags) {
      if (!tagMap.has(t)) tagMap.set(t, [])
      tagMap.get(t).push(d.id)
    }
  }
  const tags = [...tagMap.entries()]
    .map(([tag, ids]) => ({ tag, count: ids.length, documents: ids }))
    .sort((a, b) => b.count - a.count)

  // ── courses.json (collection → module → lessons) ──
  const courses = [...byCollection.entries()].map(([collection, docs]) => {
    const modules = new Map()
    for (const d of docs) {
      const key = d.module ?? '_root'
      if (!modules.has(key)) modules.set(key, [])
      modules.get(key).push(d)
    }
    const moduleList = [...modules.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], undefined, { numeric: true }))
      .map(([folder, lessons]) => ({
        folder: folder === '_root' ? null : folder,
        title: folder === '_root' ? 'Overview' : humanize(folder),
        lessonCount: lessons.length,
        lessons: lessons
          .sort((a, b) => a.slug.localeCompare(b.slug, undefined, { numeric: true }))
          .map((l) => ({ id: l.id, title: l.title, slug: l.slug, type: l.type })),
      }))
    return {
      slug: slugify(COLLECTION_NAMES[collection] ?? collection),
      name: COLLECTION_NAMES[collection] ?? humanize(collection),
      sourceFolder: collection,
      moduleCount: moduleList.filter((m) => m.folder).length,
      lessonCount: docs.length,
      modules: moduleList,
    }
  })

  // ── search-index.json ──
  const searchIndex = registry
    .filter((d) => !d.isEmpty)
    .map((d) => ({
      id: d.id,
      title: d.title,
      slug: d.slug,
      category: d.collectionName,
      type: d.type,
      difficulty: d.difficulty,
      summary: d.summary,
      keywords: [...new Set([...d.tags, ...d.title.toLowerCase().split(/\s+/)])].filter(Boolean),
      tags: d.tags,
      headings: d.headings.slice(0, 25),
    }))

  // ── knowledge-graph.json (sequential lessons + related-by-shared-tag) ──
  const nodes = registry.map((d) => ({
    id: d.id,
    title: d.title,
    category: d.collection,
    type: d.type,
  }))
  const edges = []
  // sequential edges within each course module
  for (const c of courses) {
    for (const m of c.modules) {
      for (let i = 0; i < m.lessons.length - 1; i++) {
        edges.push({ from: m.lessons[i].id, to: m.lessons[i + 1].id, rel: 'next' })
      }
    }
  }
  // related-by-tag: connect docs sharing their top tag (cap fan-out to keep graph sane)
  const topTagGroups = new Map()
  for (const d of registry) {
    const top = d.tags[0]
    if (!top) continue
    if (!topTagGroups.has(top)) topTagGroups.set(top, [])
    topTagGroups.get(top).push(d.id)
  }
  for (const [tag, ids] of topTagGroups) {
    if (ids.length < 2 || ids.length > 40) continue
    for (let i = 0; i < ids.length - 1; i++) {
      edges.push({ from: ids[i], to: ids[i + 1], rel: 'related', via: tag })
    }
  }

  // ── seo-manifest.json ──
  const seoManifest = registry
    .filter((d) => !d.isEmpty)
    .map((d) => ({
      slug: d.slug,
      title: `${d.title} · ${d.collectionName} · DocsHub`,
      description: d.summary || `${d.title} — ${d.collectionName} on DocsHub.`,
      keywords: d.tags,
      canonical: `${SITE_URL}/docs/${d.slug}`,
    }))

  // ── audit stats ──
  const titleCounts = new Map()
  for (const d of registry) {
    const key = d.title.trim().toLowerCase()
    if (!titleCounts.has(key)) titleCounts.set(key, [])
    titleCounts.get(key).push(d.slug)
  }
  const duplicateTitles = [...titleCounts.entries()]
    .filter(([, v]) => v.length > 1)
    .map(([title, slugs]) => ({ title, count: slugs.length, slugs }))
    .sort((a, b) => b.count - a.count)

  const stats = {
    generatedAt: new Date().toISOString(),
    durationMs: Date.now() - started,
    totals: {
      markdown: mdFiles.length,
      pdf: pdfFiles.length,
      registeredDocuments: registry.length,
      emptyOrStub: registry.filter((d) => d.isEmpty).length,
      collections: categories.length,
      tags: tags.length,
      graphNodes: nodes.length,
      graphEdges: edges.length,
      totalWords: registry.reduce((s, d) => s + d.wordCount, 0),
    },
    typeBreakdown: registry.reduce((acc, d) => {
      acc[d.type] = (acc[d.type] ?? 0) + 1
      return acc
    }, {}),
    difficultyBreakdown: registry.reduce((acc, d) => {
      acc[d.difficulty] = (acc[d.difficulty] ?? 0) + 1
      return acc
    }, {}),
    perCollection: categories
      .map((c) => ({ name: c.name, documents: c.documentCount, pdfs: c.pdfCount }))
      .sort((a, b) => b.documents - a.documents),
    duplicateTitleGroups: duplicateTitles.length,
    topDuplicateTitles: duplicateTitles.slice(0, 15),
    topTags: tags.slice(0, 25),
  }

  await fs.mkdir(OUT_DIR, { recursive: true })
  const write = (name, data) =>
    fs.writeFile(path.join(OUT_DIR, name), JSON.stringify(data, null, 2) + '\n', 'utf8')

  await Promise.all([
    write('registry.json', {
      generatedAt: stats.generatedAt,
      count: registry.length,
      documents: registry,
      pdfs: pdfAssets,
    }),
    write('categories.json', { count: categories.length, categories }),
    write('tags.json', { count: tags.length, tags }),
    write('courses.json', { count: courses.length, courses }),
    write('search-index.json', { count: searchIndex.length, records: searchIndex }),
    write('knowledge-graph.json', {
      nodes: nodes.length,
      edges: edges.length,
      graph: { nodes, edges },
    }),
    write('seo-manifest.json', { count: seoManifest.length, pages: seoManifest }),
    write('_stats.json', stats),
  ])

  // console summary
  console.log('✅ Content ingestion complete')
  console.table(stats.totals)
  console.log('Types:', stats.typeBreakdown)
  console.log('Difficulty:', stats.difficultyBreakdown)
  console.log(`Wrote 8 files to ${path.relative(ROOT, OUT_DIR)}/`)
}

main().catch((e) => {
  console.error('Ingestion failed:', e)
  process.exit(1)
})
