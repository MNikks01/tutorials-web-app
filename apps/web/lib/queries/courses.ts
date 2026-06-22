import { prisma } from '@docshub/database'

export interface CourseProgress {
  id: string
  title: string
  slug: string
  summary: string | null
  categoryName: string
  totalLessons: number
  completedLessons: number
  percent: number
  enrolled: boolean
  certificateSerial: string | null
}

/** A completed-page id set for a user (percent ≥ 100). Empty for anonymous. */
async function completedPageIds(userId: string | null): Promise<Set<string>> {
  if (!userId) return new Set()
  const rows = await prisma.readingProgress.findMany({
    where: { userId, percent: { gte: 100 } },
    select: { pageId: true },
  })
  return new Set(rows.map((r) => r.pageId))
}

/** All published courses (Docs) with per-user completion. `userId` null → progress 0. */
export async function getCoursesWithProgress(userId: string | null): Promise<CourseProgress[]> {
  const [docs, totals, completed] = await Promise.all([
    prisma.doc.findMany({
      where: { status: 'PUBLISHED', deletedAt: null },
      select: {
        id: true,
        title: true,
        slug: true,
        summary: true,
        category: { select: { name: true } },
      },
      orderBy: { title: 'asc' },
    }),
    prisma.page.groupBy({
      by: ['docId'],
      where: { status: 'PUBLISHED', deletedAt: null },
      _count: { _all: true },
    }),
    userId
      ? prisma.readingProgress.findMany({
          where: { userId, percent: { gte: 100 } },
          select: { page: { select: { docId: true } } },
        })
      : Promise.resolve([] as { page: { docId: string } }[]),
  ])

  const [enrollments, certificates] = await Promise.all([
    userId
      ? prisma.enrollment.findMany({ where: { userId }, select: { docId: true } })
      : Promise.resolve([] as { docId: string }[]),
    userId
      ? prisma.certificate.findMany({ where: { userId }, select: { docId: true, serial: true } })
      : Promise.resolve([] as { docId: string; serial: string }[]),
  ])
  const enrolledDocs = new Set(enrollments.map((e) => e.docId))
  const certByDoc = new Map(certificates.map((c) => [c.docId, c.serial]))

  const totalByDoc = new Map(totals.map((t) => [t.docId, t._count._all]))
  const doneByDoc = new Map<string, number>()
  for (const r of completed) doneByDoc.set(r.page.docId, (doneByDoc.get(r.page.docId) ?? 0) + 1)

  return docs.map((d) => {
    const total = totalByDoc.get(d.id) ?? 0
    const done = doneByDoc.get(d.id) ?? 0
    return {
      id: d.id,
      title: d.title,
      slug: d.slug,
      summary: d.summary,
      categoryName: d.category.name,
      totalLessons: total,
      completedLessons: done,
      percent: total > 0 ? Math.round((done / total) * 100) : 0,
      enrolled: enrolledDocs.has(d.id),
      certificateSerial: certByDoc.get(d.id) ?? null,
    }
  })
}

/** Enrollment + certificate state for one course/user. */
export async function getCourseEnrollment(docId: string, userId: string | null) {
  if (!userId) return { enrolled: false, certificateSerial: null as string | null }
  const [enrollment, certificate] = await Promise.all([
    prisma.enrollment.findUnique({ where: { userId_docId: { userId, docId } } }),
    prisma.certificate.findUnique({
      where: { userId_docId: { userId, docId } },
      select: { serial: true },
    }),
  ])
  return { enrolled: Boolean(enrollment), certificateSerial: certificate?.serial ?? null }
}

/** Public certificate lookup by serial (for the verifiable certificate page). */
export async function getCertificateBySerial(serial: string) {
  return prisma.certificate.findUnique({
    where: { serial },
    select: {
      serial: true,
      issuedAt: true,
      user: { select: { name: true } },
      doc: { select: { title: true, slug: true } },
    },
  })
}

/** Completion for a single course + the set of completed page ids (for the sidebar/pager). */
export async function getCourseProgress(docId: string, userId: string | null) {
  const [total, done] = await Promise.all([
    prisma.page.count({ where: { docId, status: 'PUBLISHED', deletedAt: null } }),
    userId
      ? prisma.readingProgress.count({
          where: { userId, percent: { gte: 100 }, page: { docId } },
        })
      : Promise.resolve(0),
  ])
  return { total, done, percent: total > 0 ? Math.round((done / total) * 100) : 0 }
}

/** Whether a single page is completed by the user. */
export async function isPageComplete(pageId: string, userId: string | null): Promise<boolean> {
  if (!userId) return false
  const ids = await completedPageIds(userId)
  return ids.has(pageId)
}

/** Completed page ids for a user, optionally scoped to one course (empty for anonymous). */
export async function getCompletedPageIds(
  userId: string | null,
  docId?: string,
): Promise<Set<string>> {
  if (!userId) return new Set()
  const rows = await prisma.readingProgress.findMany({
    where: { userId, percent: { gte: 100 }, ...(docId ? { page: { docId } } : {}) },
    select: { pageId: true },
  })
  return new Set(rows.map((r) => r.pageId))
}
