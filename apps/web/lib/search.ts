import { prisma } from '@docshub/database'
import { isSearchEnabled, searchIndex, type SearchDocType } from '@docshub/content'

export interface SearchHit {
  type: 'doc' | 'page' | 'guide' | 'tool'
  title: string
  url: string
  snippet?: string
}

export type SearchType = 'docs' | 'guides' | 'tools' | 'posts'

const TYPE_MAP: Record<SearchType, SearchDocType> = {
  docs: 'page',
  guides: 'guide',
  tools: 'tool',
  posts: 'post',
}

/**
 * Search published content. Uses Typesense when configured (`isSearchEnabled`), otherwise a
 * PostgreSQL `contains` fallback. Same return shape either way (see docs/02-technical-design).
 */
export async function searchContent(query: string, type?: SearchType): Promise<SearchHit[]> {
  const q = query.trim()
  if (!q) return []

  if (isSearchEnabled()) {
    const hits = await searchIndex(q, type ? TYPE_MAP[type] : undefined)
    return hits.map((h) => ({ type: h.type as SearchHit['type'], title: h.title, url: h.url }))
  }

  return searchPostgres(q, type)
}

async function searchPostgres(q: string, type?: SearchType): Promise<SearchHit[]> {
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
