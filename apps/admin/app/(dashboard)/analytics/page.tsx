import { prisma } from '@docshub/database'
import { conversionRate } from '@docshub/shared'
import { reindexSearch } from '@/lib/actions'

export const dynamic = 'force-dynamic'

export default async function AnalyticsAdmin() {
  const [users, subscribers, downloads, subscribersList, topDownloads] = await Promise.all([
    prisma.user.count(),
    prisma.entitlement.count({ where: { premiumAccess: true } }),
    prisma.download.count(),
    prisma.newsletterSubscriber.count(),
    prisma.download.groupBy({
      by: ['targetId'],
      where: { kind: 'DOC' },
      _count: { targetId: true },
      orderBy: { _count: { targetId: 'desc' } },
      take: 5,
    }),
  ])

  const docIds = topDownloads.map((d) => d.targetId)
  const docs = await prisma.doc.findMany({
    where: { id: { in: docIds } },
    select: { id: true, title: true },
  })
  const titleById = new Map(docs.map((d) => [d.id, d.title]))

  const kpis: [string, string][] = [
    ['Users', String(users)],
    ['Paid subscribers', String(subscribers)],
    ['Free → paid conversion', `${conversionRate(users, subscribers)}%`],
    ['Downloads', String(downloads)],
    ['Newsletter subscribers', String(subscribersList)],
  ]

  return (
    <div>
      <h1 className="text-2xl font-semibold">Analytics</h1>
      <p className="text-muted mt-1 text-sm">
        Content insights from the database. Product analytics (funnels, retention) live in PostHog.
      </p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map(([label, value]) => (
          <div key={label} className="border-border rounded-lg border p-5">
            <p className="text-muted text-sm">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>

      <section className="border-border mt-8 rounded-lg border p-4">
        <h2 className="text-sm font-semibold">Search index</h2>
        <p className="text-muted mt-1 text-sm">
          Backfill Typesense with all published content (new content indexes automatically on
          publish).
        </p>
        <form action={reindexSearch} className="mt-3">
          <button
            type="submit"
            className="border-border hover:border-accent rounded-md border px-3 py-1.5 text-xs font-medium"
          >
            Reindex all content
          </button>
        </form>
      </section>

      <h2 className="mt-10 text-lg font-semibold">Most downloaded docs</h2>
      {topDownloads.length === 0 ? (
        <p className="text-muted mt-2 text-sm">No downloads yet.</p>
      ) : (
        <ol className="mt-3 space-y-1 text-sm">
          {topDownloads.map((d) => (
            <li key={d.targetId} className="flex justify-between">
              <span>{titleById.get(d.targetId) ?? d.targetId}</span>
              <span className="text-muted">{d._count.targetId}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
