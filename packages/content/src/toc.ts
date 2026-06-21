import GithubSlugger from 'github-slugger'

export interface TocEntry {
  depth: number
  text: string
  id: string
}

/**
 * Extract a table of contents from markdown/MDX by scanning ATX headings (## and ###).
 * Skips H1 (page title) and content inside fenced code blocks. Heading ids are produced
 * with github-slugger so they match the ids `rehype-slug` injects at render time.
 */
export function extractToc(markdown: string): TocEntry[] {
  const slugger = new GithubSlugger()
  const lines = markdown.split('\n')
  const entries: TocEntry[] = []
  let inFence = false

  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue

    const match = /^(#{2,3})\s+(.+?)\s*$/.exec(line)
    if (match) {
      const depth = match[1]!.length
      const text = match[2]!.replace(/[#*`]/g, '').trim()
      entries.push({ depth, text, id: slugger.slug(text) })
    }
  }
  return entries
}
