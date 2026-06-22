import Typesense from 'typesense'
import type { Client } from 'typesense'

// v2 adds the `difficulty` facet; bumping the name recreates the collection with the new schema.
const COLLECTION = 'content_v2'

export type SearchDocType = 'page' | 'guide' | 'tool' | 'post'

export interface SearchDocument {
  id: string
  type: SearchDocType
  title: string
  body: string
  url: string
  category?: string
  difficulty?: string
}

export interface SearchHit {
  type: string
  title: string
  url: string
}

let client: Client | null = null
let resolved = false

/** Lazy Typesense client. Null (and all ops no-op) when not configured. */
function getClient(): Client | null {
  if (!resolved) {
    resolved = true
    const host = process.env.TYPESENSE_HOST
    const apiKey = process.env.TYPESENSE_API_KEY
    if (host && apiKey) {
      client = new Typesense.Client({
        nodes: [
          {
            host,
            port: Number(process.env.TYPESENSE_PORT ?? 8108),
            protocol: process.env.TYPESENSE_PROTOCOL ?? 'http',
          },
        ],
        apiKey,
        connectionTimeoutSeconds: 5,
      })
    }
  }
  return client
}

/** Whether Typesense is configured (callers fall back to Postgres search otherwise). */
export function isSearchEnabled(): boolean {
  return getClient() !== null
}

async function ensureCollection(c: Client): Promise<void> {
  try {
    await c.collections(COLLECTION).retrieve()
  } catch {
    await c.collections().create({
      name: COLLECTION,
      fields: [
        { name: 'type', type: 'string', facet: true },
        { name: 'title', type: 'string' },
        { name: 'body', type: 'string' },
        { name: 'url', type: 'string', index: false, optional: true },
        { name: 'category', type: 'string', facet: true, optional: true },
        { name: 'difficulty', type: 'string', facet: true, optional: true },
      ],
    })
  }
}

/** Upsert documents into the search index (idempotent; no-op when unconfigured). */
export async function indexDocuments(docs: SearchDocument[]): Promise<void> {
  const c = getClient()
  if (!c || docs.length === 0) return
  await ensureCollection(c)
  await c
    .collections(COLLECTION)
    .documents()
    .import(
      docs.map((d) => ({ ...d, category: d.category ?? '' })),
      { action: 'upsert' },
    )
}

/** Remove a document from the index by id. */
export async function deleteFromIndex(id: string): Promise<void> {
  const c = getClient()
  if (!c) return
  try {
    await c.collections(COLLECTION).documents(String(id)).delete()
  } catch {
    // already absent
  }
}

export interface FacetValue {
  value: string
  count: number
}
export interface FacetedResult {
  hits: SearchHit[]
  facets: { type: FacetValue[]; category: FacetValue[]; difficulty: FacetValue[] }
}

/**
 * Faceted query: returns hits plus type/category/difficulty facet counts, with optional filters.
 * Empty (no facets) when Typesense is unconfigured — callers fall back to Postgres for hits.
 */
export async function searchIndexFaceted(
  query: string,
  filters: { type?: string; category?: string; difficulty?: string } = {},
): Promise<FacetedResult> {
  const c = getClient()
  const empty: FacetedResult = { hits: [], facets: { type: [], category: [], difficulty: [] } }
  if (!c || !query.trim()) return empty

  const filterClauses: string[] = []
  if (filters.type) filterClauses.push(`type:=${filters.type}`)
  if (filters.category) filterClauses.push(`category:=\`${filters.category}\``)
  if (filters.difficulty) filterClauses.push(`difficulty:=${filters.difficulty}`)

  const res = await c
    .collections<SearchDocument>(COLLECTION)
    .documents()
    .search({
      q: query,
      query_by: 'title,body',
      facet_by: 'type,category,difficulty',
      max_facet_values: 50,
      per_page: 20,
      ...(filterClauses.length ? { filter_by: filterClauses.join(' && ') } : {}),
    })

  const facetOf = (name: string): FacetValue[] =>
    (res.facet_counts ?? [])
      .find((f) => f.field_name === name)
      ?.counts.filter((x) => x.value !== '')
      .map((x) => ({ value: x.value, count: x.count })) ?? []

  return {
    hits: (res.hits ?? []).map((h) => ({
      type: h.document.type,
      title: h.document.title,
      url: h.document.url,
    })),
    facets: {
      type: facetOf('type'),
      category: facetOf('category'),
      difficulty: facetOf('difficulty'),
    },
  }
}

/** Query the index. Returns [] when unconfigured (caller falls back to Postgres). */
export async function searchIndex(query: string, type?: SearchDocType): Promise<SearchHit[]> {
  const c = getClient()
  if (!c || !query.trim()) return []
  const res = await c
    .collections<SearchDocument>(COLLECTION)
    .documents()
    .search({
      q: query,
      query_by: 'title,body',
      ...(type ? { filter_by: `type:=${type}` } : {}),
      per_page: 10,
    })
  return (res.hits ?? []).map((h) => ({
    type: h.document.type,
    title: h.document.title,
    url: h.document.url,
  }))
}
