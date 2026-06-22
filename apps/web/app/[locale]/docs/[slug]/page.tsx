import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Link } from '@/i18n/navigation'
import { getDocBySlug } from '@/lib/queries/docs'
import { getCourseProgress, getCompletedPageIds, getCourseEnrollment } from '@/lib/queries/courses'
import { getCurrentUser } from '@/lib/current-user'
import { buildSidebar, flattenPages } from '@/lib/docs-nav'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PdfDownloads } from '@/components/pdf-downloads'
import { EnrollButton } from '@/components/enroll-button'

export const dynamic = 'force-dynamic'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const data = await getDocBySlug(slug)
  if (!data) return { title: 'Not found' }
  return {
    title: data.doc.title,
    description: data.doc.summary ?? `${data.doc.title} — a course on DocsHub.`,
    alternates: { canonical: `/docs/${slug}` },
  }
}

/** Course overview: progress, start/continue, and the full module → lesson outline. */
export default async function DocOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getDocBySlug(slug)
  if (!data) notFound()

  const user = await getCurrentUser()
  const ordered = flattenPages(data.chapters, data.pages)

  if (ordered.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">{data.doc.title}</h1>
        <p className="text-muted mt-2">This course has no published lessons yet.</p>
      </div>
    )
  }

  const [progress, completed, enrollment] = await Promise.all([
    getCourseProgress(data.doc.id, user?.id ?? null),
    getCompletedPageIds(user?.id ?? null, data.doc.id),
    getCourseEnrollment(data.doc.id, user?.id ?? null),
  ])
  const groups = buildSidebar(data.chapters, data.pages)
  const resume = ordered.find((p) => !completed.has(p.id)) ?? ordered[0]!
  const started = progress.done > 0

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Breadcrumbs
        items={[
          { label: 'Docs', href: '/docs' },
          { label: data.doc.category.name },
          { label: data.doc.title },
        ]}
      />

      <h1 className="mt-4 text-3xl font-bold tracking-tight">{data.doc.title}</h1>
      {data.doc.summary ? <p className="text-muted mt-2">{data.doc.summary}</p> : null}
      <p className="text-muted mt-1 text-sm">
        {ordered.length} lessons · {groups.filter((g) => g.chapter).length} modules
      </p>

      {/* Progress + start/continue */}
      <div className="border-border mt-6 rounded-lg border p-5">
        {user ? (
          <>
            <div className="text-muted flex items-center justify-between text-sm">
              <span>
                {progress.done} / {progress.total} completed
              </span>
              <span>{progress.percent}%</span>
            </div>
            <div
              className="bg-border mt-2 h-1.5 overflow-hidden rounded-full"
              role="progressbar"
              aria-valuenow={progress.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`${data.doc.title} progress`}
            >
              <div className="bg-accent h-full" style={{ width: `${progress.percent}%` }} />
            </div>
          </>
        ) : (
          <p className="text-muted text-sm">Sign in to track your progress through this course.</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link
            href={`/docs/${slug}/${resume.slug}`}
            className="bg-accent text-accent-fg inline-block rounded-md px-4 py-2 text-sm font-medium"
          >
            {started ? 'Continue learning' : 'Start course'} →
          </Link>
          {user ? <EnrollButton docId={data.doc.id} initialEnrolled={enrollment.enrolled} /> : null}
          {enrollment.certificateSerial ? (
            <Link
              href={`/certificates/${enrollment.certificateSerial}`}
              className="text-accent text-sm font-medium"
            >
              🎓 View certificate
            </Link>
          ) : null}
        </div>
      </div>

      {/* Module → lesson outline */}
      <div className="mt-10 space-y-6">
        {groups.map((g, i) => (
          <section key={g.chapter?.id ?? `loose-${i}`}>
            {g.chapter ? (
              <h2 className="text-lg font-semibold">{g.chapter.title}</h2>
            ) : (
              <h2 className="text-lg font-semibold">Overview</h2>
            )}
            <ul className="border-border mt-2 divide-y rounded-md border">
              {g.pages.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/docs/${slug}/${p.slug}`}
                    className="hover:bg-surface flex items-center justify-between px-3 py-2 text-sm"
                  >
                    <span>
                      {completed.has(p.id) ? (
                        <span className="text-accent mr-2" aria-label="completed">
                          ✓
                        </span>
                      ) : null}
                      {p.title}
                    </span>
                    {p.isPremium ? (
                      <span className="text-muted text-xs uppercase">Premium</span>
                    ) : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <PdfDownloads docSlug={slug} />
    </div>
  )
}
