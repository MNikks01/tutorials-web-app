import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { searchContentFaceted } from '@/lib/search'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search documentation, guides, and AI tools.',
  robots: { index: false },
}

type SP = { q?: string; type?: string; category?: string; difficulty?: string }

function buildHref(sp: SP, patch: Partial<SP>): string {
  const next = { ...sp, ...patch }
  const params = new URLSearchParams()
  if (next.q) params.set('q', next.q)
  if (next.type) params.set('type', next.type)
  if (next.category) params.set('category', next.category)
  if (next.difficulty) params.set('difficulty', next.difficulty)
  return `/search?${params.toString()}`
}

function Facet({
  title,
  paramKey,
  values,
  active,
  sp,
}: {
  title: string
  paramKey: 'type' | 'category' | 'difficulty'
  values: { value: string; count: number }[]
  active?: string
  sp: SP
}) {
  if (values.length === 0) return null
  return (
    <div>
      <p className="text-muted text-xs font-semibold uppercase tracking-wide">{title}</p>
      <ul className="mt-2 space-y-1">
        {active ? (
          <li>
            <Link href={buildHref(sp, { [paramKey]: undefined })} className="text-accent text-sm">
              ✕ Clear {title.toLowerCase()}
            </Link>
          </li>
        ) : null}
        {values.slice(0, 12).map((v) => (
          <li key={v.value}>
            <Link
              href={buildHref(sp, { [paramKey]: v.value })}
              className={`text-sm ${active === v.value ? 'text-accent font-medium' : 'text-muted hover:text-fg'}`}
            >
              {v.value} <span className="text-muted text-xs">({v.count})</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  const q = sp.q ?? ''
  const { hits, facets, enabled } = await searchContentFaceted(q, {
    type: sp.type,
    category: sp.category,
    difficulty: sp.difficulty,
  })

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Search' }]} />
      <h1 className="mt-4 text-2xl font-bold">Search</h1>

      <form action="/search" method="get" className="mt-6">
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search docs, guides, tools…"
          aria-label="Search query"
          className="border-border bg-bg focus-visible:border-accent w-full rounded-md border px-4 py-2 text-sm"
        />
      </form>

      {q ? (
        <div className="mt-6 grid gap-8 sm:grid-cols-[12rem_minmax(0,1fr)]">
          {/* Facets */}
          <aside className="space-y-6">
            {enabled ? (
              <>
                <Facet title="Type" paramKey="type" values={facets.type} active={sp.type} sp={sp} />
                <Facet
                  title="Difficulty"
                  paramKey="difficulty"
                  values={facets.difficulty}
                  active={sp.difficulty}
                  sp={sp}
                />
                <Facet
                  title="Category"
                  paramKey="category"
                  values={facets.category}
                  active={sp.category}
                  sp={sp}
                />
              </>
            ) : (
              <p className="text-muted text-xs">Facets need Typesense (not configured).</p>
            )}
          </aside>

          {/* Results */}
          <div>
            <p className="text-muted text-sm">
              {hits.length} result{hits.length === 1 ? '' : 's'} for “{q}”
              {sp.type ? ` · ${sp.type}` : ''}
              {sp.difficulty ? ` · ${sp.difficulty}` : ''}
              {sp.category ? ` · ${sp.category}` : ''}
            </p>
            <ul className="mt-4 space-y-2">
              {hits.map((hit) => (
                <li key={hit.url}>
                  <Link
                    href={hit.url}
                    className="border-border hover:border-accent block rounded-md border p-3"
                  >
                    <span className="text-muted text-xs uppercase tracking-wide">{hit.type}</span>
                    <p className="font-medium">{hit.title}</p>
                    {hit.snippet ? <p className="text-muted text-sm">{hit.snippet}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </div>
  )
}
