import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { adsDisabled, canDownloadBundle } from '@docshub/shared'
import { getDocCategories } from '@/lib/queries/docs'
import { getCurrentPlan } from '@/lib/current-user'
import { requestCategoryBundle } from '@/lib/downloads-actions'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { AdSlot } from '@/components/ad-slot'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Documentation',
  description: 'Browse technical documentation by category.',
  alternates: { canonical: '/docs' },
}

export default async function DocsIndexPage() {
  const [categories, plan] = await Promise.all([getDocCategories(), getCurrentPlan()])

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Docs' }]} />
      <h1 className="mt-4 text-3xl font-bold">Documentation</h1>
      <p className="text-muted mt-2">Browse documentation by category.</p>

      <AdSlot hidden={adsDisabled(plan)} />

      {categories.length === 0 ? (
        <p className="text-muted mt-10">No published documentation yet.</p>
      ) : (
        <div className="mt-10 space-y-10">
          {categories.map((category) => (
            <section key={category.id}>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">{category.name}</h2>
                {canDownloadBundle(plan) ? (
                  <form action={requestCategoryBundle.bind(null, category.id)}>
                    <button
                      type="submit"
                      className="border-border hover:border-accent rounded-md border px-3 py-1 text-xs font-medium"
                    >
                      Download category (.zip)
                    </button>
                  </form>
                ) : null}
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {category.docs.map((doc) => (
                  <li key={doc.id}>
                    <Link
                      href={`/docs/${doc.slug}`}
                      className="border-border bg-surface-2 hover:border-border-strong block h-full rounded-xl border p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <p className="text-fg font-semibold">{doc.title}</p>
                      {doc.summary ? (
                        <p className="text-fg-muted mt-1 line-clamp-2 text-sm leading-relaxed">
                          {doc.summary}
                        </p>
                      ) : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
