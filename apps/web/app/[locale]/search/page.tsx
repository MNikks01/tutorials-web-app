import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { searchContent } from '@/lib/search'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search documentation, guides, and AI tools.',
  robots: { index: false },
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>
}) {
  const { q = '' } = await searchParams
  const results = q ? await searchContent(q) : []

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Search' }]} />
      <h1 className="mt-4 text-2xl font-bold">Search</h1>

      <form action="/search" method="get" className="mt-6">
        <label htmlFor="q" className="sr-only">
          Search query
        </label>
        <input
          id="q"
          name="q"
          defaultValue={q}
          placeholder="Search docs, guides, tools…"
          className="border-border bg-bg focus-visible:border-accent w-full rounded-md border px-4 py-2 text-sm"
        />
      </form>

      {q ? (
        <p className="text-muted mt-6 text-sm">
          {results.length} result{results.length === 1 ? '' : 's'} for “{q}”
        </p>
      ) : null}

      <ul className="mt-4 space-y-2">
        {results.map((hit) => (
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
  )
}
