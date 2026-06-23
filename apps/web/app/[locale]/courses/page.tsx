import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { getCoursesWithProgress } from '@/lib/queries/courses'
import { getCurrentUser } from '@/lib/current-user'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Courses',
  description: 'Structured, multi-module courses — track your progress lesson by lesson.',
  alternates: { canonical: '/courses' },
}

export default async function CoursesPage() {
  const user = await getCurrentUser()
  const courses = await getCoursesWithProgress(user?.id ?? null)
  const enrolled = courses.filter((c) => c.completedLessons > 0).length

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Courses' }]} />
      <h1 className="mt-4 text-3xl font-bold">Courses</h1>
      <p className="text-muted mt-2">
        {user
          ? `Pick up where you left off — ${enrolled} in progress.`
          : 'Structured, multi-module courses. Sign in to track your progress.'}
      </p>

      {courses.length === 0 ? (
        <p className="text-muted mt-10">No courses published yet.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {courses.map((c) => (
            <li key={c.id}>
              <Link
                href={`/docs/${c.slug}`}
                className="border-border bg-surface-2 hover:border-border-strong group block rounded-xl border p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
              >
                <p className="text-accent text-xs font-medium uppercase tracking-wide">
                  {c.categoryName}
                </p>
                <h2 className="group-hover:text-accent mt-1 text-lg font-semibold">{c.title}</h2>
                {c.summary ? (
                  <p className="text-muted mt-1 line-clamp-2 text-sm">{c.summary}</p>
                ) : null}

                <div className="mt-4">
                  <div className="text-muted flex items-center justify-between text-xs">
                    <span>
                      {c.completedLessons} / {c.totalLessons} lessons
                    </span>
                    <span>{c.percent}%</span>
                  </div>
                  <div
                    className="bg-border mt-1 h-1.5 overflow-hidden rounded-full"
                    role="progressbar"
                    aria-valuenow={c.percent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label={`${c.title} progress`}
                  >
                    <div className="bg-accent h-full" style={{ width: `${c.percent}%` }} />
                  </div>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <p className="text-accent text-sm font-medium">
                    {c.completedLessons > 0 ? 'Continue →' : 'Start course →'}
                  </p>
                  {c.enrolled ? <span className="text-muted text-xs">Enrolled</span> : null}
                  {c.certificateSerial ? (
                    <span className="text-accent text-xs">🎓 Certificate</span>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
