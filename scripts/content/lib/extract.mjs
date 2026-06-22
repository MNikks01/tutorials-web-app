// Pure helpers for content extraction. No side effects, no I/O — easy to unit-test.

/** Directory names that are never content (vendored deps, build output, VCS). */
export const IGNORED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'build',
  '.next',
  '.turbo',
  'coverage',
  '.cache',
])

const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'this',
  'that',
  'from',
  'into',
  'your',
  'you',
  'are',
  'was',
  'were',
  'have',
  'has',
  'a',
  'an',
  'of',
  'to',
  'in',
  'on',
  'is',
  'it',
  'as',
  'by',
  'be',
  'or',
  'at',
  'we',
  'our',
  'how',
  'what',
  'why',
  'when',
  'readme',
  'module',
  'part',
  'lesson',
  'lab',
  'intro',
  'introduction',
  // structural heading noise (appears in nearly every doc, carries no topical signal)
  'folder',
  'structure',
  'exists',
  'topic',
  'overview',
  'summary',
  'contents',
  'table',
  'prerequisites',
  'problem',
  'solves',
  'section',
  'example',
  'examples',
])

/** Slugify any string into a URL-safe kebab token. */
export function slugify(input) {
  return String(input)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/['"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
}

/** Convert a kebab/path token into a human title (fallback when no H1 exists). */
export function humanize(input) {
  return String(input)
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/^\d+[-_.]?/, (m) => m) // keep leading numbers, cleaned below
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

/** Strip code fences / inline code / markdown syntax for word counting & summaries. */
function stripMarkdown(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ') // fenced code
    .replace(/`[^`]*`/g, ' ') // inline code
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ') // images
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // links → text
    .replace(/^[#>*\-+|]+/gm, ' ') // leading markdown markers
    .replace(/[*_~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** First `# H1` text, or null. */
export function extractTitle(md) {
  const m = md.match(/^\s*#\s+(.+?)\s*$/m)
  return m ? m[1].replace(/[*_`]/g, '').trim() : null
}

/** All ATX headings with level + text (for TOC / search). */
export function extractHeadings(md) {
  const out = []
  const re = /^(#{1,6})\s+(.+?)\s*$/gm
  let m
  while ((m = re.exec(md))) {
    out.push({ level: m[1].length, text: m[2].replace(/[*_`]/g, '').trim() })
  }
  return out
}

/** First real paragraph after the title, trimmed to ~200 chars. */
export function extractSummary(md) {
  const body = md.replace(/^\s*#\s+.+$/m, '') // drop the H1
  const plain = stripMarkdown(body)
  if (!plain) return ''
  const firstSentenceBlock = plain.slice(0, 400)
  const trimmed =
    firstSentenceBlock.length > 200
      ? firstSentenceBlock.slice(0, 197).replace(/\s+\S*$/, '') + '…'
      : firstSentenceBlock
  return trimmed.trim()
}

export function wordCount(md) {
  const plain = stripMarkdown(md)
  if (!plain) return 0
  return plain.split(/\s+/).filter(Boolean).length
}

export function readingTimeMinutes(words) {
  return Math.max(1, Math.round(words / 200))
}

/**
 * Classify a document type from its path + filename.
 * Order matters: most specific wins.
 */
export function detectType(relPath) {
  const p = relPath.toLowerCase()
  const base = p.split('/').pop() ?? ''
  if (/cheat[\s-]?sheet/.test(p)) return 'cheatsheet'
  if (/(^|\/)(interview|interview-preparation)(\/|$)|interview/.test(p)) return 'reference'
  if (/roadmap|study-plan|dependency-graph|curriculum-overview/.test(p)) return 'reference'
  if (/\blab(-|s\/|\b)|exercise/.test(base)) return 'tutorial'
  if (/\bproject/.test(p)) return 'tutorial'
  if (/cheatsheets?\//.test(p)) return 'cheatsheet'
  if (
    /(class-diagram|sequence-diagram|api-design|database-design|capacity-estimation|implementation-notes)/.test(
      base,
    )
  )
    return 'reference'
  if (/blog/.test(p)) return 'blog'
  if (/guide/.test(p)) return 'guide'
  return 'documentation'
}

/** Infer difficulty from explicit tokens, then module numbering, else beginner. */
export function detectDifficulty(relPath) {
  const p = relPath.toLowerCase()
  if (/beginner|basics|fundamental|getting-started|intro/.test(p)) return 'beginner'
  if (/advanced|expert|production|scaling|optimization|internals/.test(p)) return 'advanced'
  if (/intermediate/.test(p)) return 'intermediate'
  const moduleNum = p.match(/(?:module|part|lesson|chapter)[-_]?(\d{1,2})/)
  if (moduleNum) {
    const n = Number(moduleNum[1])
    if (n <= 6) return 'beginner'
    if (n <= 14) return 'intermediate'
    return 'advanced'
  }
  return 'beginner'
}

/** Derive up to `max` tags from path tokens + headings keywords. */
export function deriveTags(relPath, headings, max = 8) {
  const tokens = new Map()
  const add = (raw) => {
    const t = slugify(raw)
    if (!t || t.length < 3 || STOPWORDS.has(t)) return
    if (/^\d+$/.test(t)) return
    tokens.set(t, (tokens.get(t) ?? 0) + 1)
  }
  // path segments (minus filename), split on kebab and numbering
  const segs = relPath.split('/').slice(0, -1)
  for (const seg of segs) {
    for (const w of seg.replace(/^\d+[-_.]?/, '').split(/[-_\s]+/)) add(w)
  }
  // top 2 headings worth of keywords
  for (const h of headings.slice(0, 4)) {
    for (const w of h.text.split(/[-_\s]+/)) add(w)
  }
  return [...tokens.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, max)
    .map(([t]) => t)
}

// ── Importer helpers (Doc/Chapter/Page mapping) ─────────

/** Chapter ordering: numbered modules first (by number), then named folders last. */
export function chapterOrder(folder) {
  const m = String(folder).match(/(\d{1,3})/)
  return m ? Number(m[1]) : 900
}

/** Flatten a registry slug into a single URL segment unique within its Doc. */
export function pageSlugWithin(collection, registrySlug) {
  const prefix = `${collection}/`
  const sub = registrySlug.startsWith(prefix)
    ? registrySlug.slice(prefix.length)
    : registrySlug === collection
      ? ''
      : registrySlug
  const flat = slugify(sub.replace(/\//g, '-'))
  return flat || 'index'
}
