'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@docshub/database'
import { auth } from '@/auth'
import { issueCertificateIfComplete } from '@/lib/enrollment-actions'

export interface ProgressResult {
  ok: boolean
  completed: boolean
  reason?: 'unauthenticated'
}

/**
 * Toggle a lesson's "completed" state for the current user (percent 100 ↔ removed).
 * Implicit enrollment: the first completed lesson enrolls the user in the course.
 */
export async function togglePageComplete(pageId: string): Promise<ProgressResult> {
  const session = await auth()
  if (!session?.user) return { ok: false, completed: false, reason: 'unauthenticated' }
  const userId = session.user.id

  const page = await prisma.page.findFirst({
    where: { id: pageId, status: 'PUBLISHED', deletedAt: null },
    select: { id: true, doc: { select: { slug: true } } },
  })
  if (!page) return { ok: false, completed: false }

  const existing = await prisma.readingProgress.findUnique({
    where: { userId_pageId: { userId, pageId } },
    select: { percent: true },
  })

  let completed: boolean
  if (existing && existing.percent >= 100) {
    await prisma.readingProgress.delete({ where: { userId_pageId: { userId, pageId } } })
    completed = false
  } else {
    await prisma.readingProgress.upsert({
      where: { userId_pageId: { userId, pageId } },
      update: { percent: 100, lastReadAt: new Date() },
      create: { userId, pageId, percent: 100 },
    })
    completed = true
    // Completing the last lesson auto-issues a certificate.
    const docId = (await prisma.page.findUnique({ where: { id: pageId }, select: { docId: true } }))
      ?.docId
    if (docId) await issueCertificateIfComplete(userId, docId)
  }

  revalidatePath('/courses')
  revalidatePath(`/docs/${page.doc.slug}`)
  return { ok: true, completed }
}
