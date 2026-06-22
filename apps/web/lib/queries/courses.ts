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
    }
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
