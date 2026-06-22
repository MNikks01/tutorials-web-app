import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { getPublishedGuides } from '@/lib/queries/guides'
import { titleCase } from '@/lib/tools-format'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

import type { Difficulty } from '@docshub/database'

const DIFFICULTIES = ['BEGINNER', 'INTERMEDIATE', 'ADVANCED'] as const satisfies Difficulty[]

export const metadata: Metadata = {
  title: 'Setup Guides',
  description: 'Task-oriented, step-by-step setup guides for tools, frameworks, and workflows.',
  alternates: { canonical: '/guides' },
}

function buildHref(difficulty?: string): string {
  return difficulty ? `/guides?difficulty=${difficulty}` : '/guides'
}

function chipClass(active: boolean): string {
  return [
    'rounded-full border px-3 py-1 text-sm',
    active ? 'border-accent text-fg' : 'border-border text-muted hover:text-fg',
  ].join(' ')
}

export default async function GuidesPage({
  searchParams,
}: {
  searchParams: Promise<{ difficulty?: string }>
}) {
  const sp = await searchParams
  const difficulty = DIFFICULTIES.includes(sp.difficulty as Difficulty)
    ? (sp.difficulty as Difficulty)
    : undefined

  const guides = await getPublishedGuides({ difficulty })

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Guides' }]} />
      <h1 className="mt-4 text-3xl font-bold">Setup Guides</h1>
      <p className="text-muted mt-2">
        Task-oriented, step-by-step guides to get tools and workflows running fast.
      </p>

      {/* Difficulty filter */}
      <nav aria-label="Filter by difficulty" className="mt-6 flex flex-wrap gap-2">
        <Link href={buildHref()} className={chipClass(!difficulty)}>
          All levels
        </Link>
        {DIFFICULTIES.map((d) => (
          <Link key={d} href={buildHref(d)} className={chipClass(difficulty === d)}>
            {titleCase(d)}
          </Link>
        ))}
      </nav>

      {guides.length === 0 ? (
        <p className="text-muted mt-10">No guides published yet. Check back soon.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {guides.map((guide) => (
            <li key={guide.id}>
              <Link href={`/guides/${guide.slug}`} className="group block">
                <p className="text-muted text-xs">
                  {guide.category?.name ?? 'General'} · {titleCase(guide.difficulty)}
                  {guide.isPremium ? ' · Premium' : ''}
                </p>
                <h2 className="group-hover:text-accent mt-1 text-xl font-semibold">
                  {guide.title}
                </h2>
                {guide.summary ? <p className="text-muted mt-1">{guide.summary}</p> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
