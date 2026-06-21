import { prisma } from '@docshub/database'

export interface SearchHit {
  type: 'doc' | 'page' | 'guide' | 'tool'
  title: string
  url: string
  snippet?: string
}

export type SearchType = 'docs' | 'guides' | 'tools' | 'posts'

/**
 * Search across published content. Phase 2 uses a PostgreSQL `contains` fallback; Phase 2+
 * swaps in Typesense behind the same interface (see docs/02-technical-design.md). The query
 * shape is kept narrow so the Typesense adapter is a drop-in replacement.
 */
export async function searchContent(query: string, type?: SearchType): Promise<SearchHit[]> {
  const q = query.trim()
  if (!q) return []

  const hits: SearchHit[] = []
  const insensitive = { contains: q, mode: 'insensitive' as const }

  if (!type || type === 'docs') {
    const pages = await prisma.page.findMany({
      where: { status: 'PUBLISHED', deletedAt: null, title: insensitive },
      include: { doc: { select: { slug: true } } },
      take: 10,
    })
    hits.push(
      ...pages.map((p) => ({
        type: 'page' as const,
        title: p.title,
        url: `/docs/${p.doc.slug}/${p.slug}`,
      })),
    )
  }

  if (!type || type === 'tools') {
    const tools = await prisma.aiTool.findMany({
      where: { status: 'PUBLISHED', name: insensitive },
      take: 10,
    })
    hits.push(
      ...tools.map((t) => ({
        type: 'tool' as const,
        title: t.name,
        url: `/tools/${t.slug}`,
        snippet: t.description,
      })),
    )
  }

  return hits
}
