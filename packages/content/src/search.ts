import Typesense from 'typesense'
import type { Client } from 'typesense'

const COLLECTION = 'content'

export type SearchDocType = 'page' | 'guide' | 'tool' | 'post'

export interface SearchDocument {
  id: string
  type: SearchDocType
  title: string
  body: string
  url: string
  category?: string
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
