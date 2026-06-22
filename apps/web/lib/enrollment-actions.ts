'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@docshub/database'
import { auth } from '@/auth'

export interface EnrollResult {
  ok: boolean
  reason?: 'unauthenticated'
}

/** Enroll the current user in a course (idempotent). */
export async function enroll(docId: string): Promise<EnrollResult> {
  const session = await auth()
  if (!session?.user) return { ok: false, reason: 'unauthenticated' }
  const doc = await prisma.doc.findFirst({
    where: { id: docId, status: 'PUBLISHED', deletedAt: null },
    select: { id: true, slug: true },
  })
  if (!doc) return { ok: false }
  await prisma.enrollment.upsert({
    where: { userId_docId: { userId: session.user.id, docId } },
    update: {},
    create: { userId: session.user.id, docId },
  })
  revalidatePath(`/docs/${doc.slug}`)
  revalidatePath('/courses')
  return { ok: true }
}

/**
 * Issue a course-completion certificate when every published lesson is complete. Idempotent
 * (unique on [userId, docId]). Called after a lesson is marked complete. Returns the serial if
 * a certificate exists/was created.
 */
export async function issueCertificateIfComplete(
  userId: string,
  docId: string,
): Promise<string | null> {
  const [total, done] = await Promise.all([
    prisma.page.count({ where: { docId, status: 'PUBLISHED', deletedAt: null } }),
    prisma.readingProgress.count({ where: { userId, percent: { gte: 100 }, page: { docId } } }),
  ])
  if (total === 0 || done < total) return null

  const cert = await prisma.certificate.upsert({
    where: { userId_docId: { userId, docId } },
    update: {},
    create: { userId, docId },
    select: { serial: true },
  })
  return cert.serial
}
