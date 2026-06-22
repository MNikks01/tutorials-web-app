import { prisma } from '@docshub/database'
import {
  isSearchEnabled,
  searchIndex,
  searchIndexFaceted,
  type SearchDocType,
  type FacetValue,
} from '@docshub/content'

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

export interface FacetedSearch {
  hits: SearchHit[]
  facets: { type: FacetValue[]; category: FacetValue[]; difficulty: FacetValue[] }
  enabled: boolean
}

/**
 * Faceted search (Typesense): hits + type/category/difficulty facet counts, filterable. Falls
 * back to the Postgres hit list (no facets) when Typesense is unconfigured.
 */
export async function searchContentFaceted(
  query: string,
  filters: { type?: string; category?: string; difficulty?: string } = {},
): Promise<FacetedSearch> {
  const q = query.trim()
  const enabled = isSearchEnabled()
  const emptyFacets = { type: [], category: [], difficulty: [] }
  if (!q) return { hits: [], facets: emptyFacets, enabled }

  if (enabled) {
    const res = await searchIndexFaceted(q, filters)
    return {
      hits: res.hits.map((h) => ({
        type: h.type as SearchHit['type'],
        title: h.title,
        url: h.url,
      })),
      facets: res.facets,
      enabled,
    }
  }
  const hits = await searchPostgres(q, filters.type as SearchType | undefined)
  return { hits, facets: emptyFacets, enabled }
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
