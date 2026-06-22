#!/usr/bin/env node
// Generate AI-discoverability artifacts from the content registry.
//
//   node scripts/content/ai-discoverability.mjs   (run after ingest.mjs)
//
// Output (content/ai/):
//   llms.txt        concise, llmstxt.org-style index (one section per course)
//   llms-full.txt   every document with summary (full corpus map)
//   mcp.json        MCP resource manifest exposing the corpus as readable resources
//   sitemap-content.xml  <url> entries for every published doc slug
//
// These are static *sources*. The web app's live /llms.txt and /sitemap.xml routes can
// import the registry directly; this script produces inspectable, cacheable snapshots.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..', '..')
const OUT_DIR = path.join(ROOT, 'content', 'ai')
const SITE_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://docshub.local'

const registry = JSON.parse(await fs.readFile(path.join(ROOT, 'content', 'registry.json'), 'utf8'))
const courses = JSON.parse(await fs.readFile(path.join(ROOT, 'content', 'courses.json'), 'utf8'))
const docs = registry.documents.filter((d) => !d.isEmpty)
const docUrl = (slug) => `${SITE_URL}/docs/${slug}`

// ── llms.txt ──
let llms = `# DocsHub\n\n`
llms += `> A documentation & knowledge platform: structured technical courses, setup guides, an AI-tools directory, and a blog. ${docs.length} documents across ${courses.count} courses.\n\n`
llms += `This file helps LLMs discover DocsHub content. Each link is a readable documentation page.\n\n`
for (const c of courses.courses.sort((a, b) => b.lessonCount - a.lessonCount)) {
  llms += `## ${c.name}\n\n`
  const lessons = c.modules.flatMap((m) => m.lessons).slice(0, 12)
  for (const l of lessons) llms += `- [${l.title}](${docUrl(l.slug)})\n`
  if (c.lessonCount > 12) llms += `- …and ${c.lessonCount - 12} more in ${c.name}\n`
  llms += `\n`
}

// ── llms-full.txt ──
let full = `# DocsHub — Full Content Map\n\n${docs.length} documents.\n\n`
for (const c of courses.courses) {
  full += `\n## ${c.name} (${c.lessonCount})\n\n`
  for (const m of c.modules) {
    if (m.folder) full += `### ${m.title}\n\n`
    for (const l of m.lessons) {
      const d = registry.documents.find((x) => x.id === l.id)
      full += `- [${l.title}](${docUrl(l.slug)})`
      if (d?.summary) full += ` — ${d.summary}`
      full += `\n`
    }
  }
}

// ── mcp.json (resource manifest) ──
const mcp = {
  schemaVersion: '2024-11-05',
  name: 'docshub-content',
  description: 'DocsHub documentation corpus exposed as MCP resources.',
  resources: docs.map((d) => ({
    uri: `docshub://docs/${d.slug}`,
    name: d.title,
    description: d.summary || `${d.title} (${d.collectionName})`,
    mimeType: 'text/markdown',
    annotations: { category: d.collectionName, type: d.type, difficulty: d.difficulty },
  })),
}

// ── sitemap-content.xml ──
const sitemap =
  `<?xml version="1.0" encoding="UTF-8"?>\n` +
  `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  docs
    .map(
      (d) =>
        `  <url>\n    <loc>${docUrl(d.slug)}</loc>\n    <changefreq>weekly</changefreq>\n  </url>`,
    )
    .join('\n') +
  `\n</urlset>\n`

await fs.mkdir(OUT_DIR, { recursive: true })
await Promise.all([
  fs.writeFile(path.join(OUT_DIR, 'llms.txt'), llms, 'utf8'),
  fs.writeFile(path.join(OUT_DIR, 'llms-full.txt'), full, 'utf8'),
  fs.writeFile(path.join(OUT_DIR, 'mcp.json'), JSON.stringify(mcp, null, 2) + '\n', 'utf8'),
  fs.writeFile(path.join(OUT_DIR, 'sitemap-content.xml'), sitemap, 'utf8'),
])

console.log(`✅ AI-discoverability artifacts written to content/ai/`)
console.log(
  `   llms.txt, llms-full.txt, mcp.json (${mcp.resources.length} resources), sitemap-content.xml`,
)
