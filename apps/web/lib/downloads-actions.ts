'use server'

import { redirect } from 'next/navigation'
import JSZip from 'jszip'
import { prisma } from '@docshub/database'
import { canDownloadBundle } from '@docshub/shared'
import { auth } from '@/auth'
import { getCurrentPlan } from '@/lib/current-user'
import { uploadObject, signedDownloadUrl } from '@/lib/storage'
import { downloadKey } from '@/lib/downloads'
import { captureEvent } from '@/lib/analytics'

function pageFilename(order: number, slug: string): string {
  return `${String(order).padStart(2, '0')}-${slug}.md`
}

/**
 * Generate a zip of all published pages in a doc, upload to S3, record the download, and
 * redirect to a short-lived signed URL. Pro-only; entitlement + audit enforced server-side.
 */
export async function requestDocBundle(docId: string) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const plan = await getCurrentPlan()
  if (!canDownloadBundle(plan)) redirect('/pricing')

  const doc = await prisma.doc.findFirst({
    where: { id: docId, status: 'PUBLISHED', deletedAt: null },
    include: {
      pages: {
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: { order: 'asc' },
        select: { order: true, slug: true, mdx: true },
      },
    },
  })
  if (!doc) redirect('/docs')

  const zip = new JSZip()
  const folder = zip.folder(doc.slug) ?? zip
  folder.file('README.md', `# ${doc.title}\n\n${doc.summary ?? ''}\n`)
  for (const p of doc.pages) folder.file(pageFilename(p.order, p.slug), p.mdx)
  const buffer = await zip.generateAsync({ type: 'nodebuffer' })

  const key = downloadKey(session.user.id, 'DOC', doc.slug)
  await uploadObject(key, buffer, 'application/zip')

  await prisma.download.create({
    data: {
      userId: session.user.id,
      kind: 'DOC',
      targetId: doc.id,
      s3Key: key,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  })
  await prisma.auditLog.create({
    data: { actorId: session.user.id, action: 'download.doc', entity: 'Doc', entityId: doc.id },
  })
  await captureEvent('download', session.user.id, { kind: 'DOC', docId: doc.id })

  const url = await signedDownloadUrl(key, `${doc.slug}.zip`)
  redirect(url)
}

/** Zip every published page of every published doc in a category. Pro-only. */
export async function requestCategoryBundle(categoryId: string) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const plan = await getCurrentPlan()
  if (!canDownloadBundle(plan)) redirect('/pricing')

  const category = await prisma.category.findUnique({
    where: { id: categoryId },
    include: {
      docs: {
        where: { status: 'PUBLISHED', deletedAt: null },
        include: {
          pages: {
            where: { status: 'PUBLISHED', deletedAt: null },
            orderBy: { order: 'asc' },
            select: { order: true, slug: true, mdx: true },
          },
        },
      },
    },
  })
  if (!category) redirect('/docs')

  const zip = new JSZip()
  for (const doc of category.docs) {
    const folder = zip.folder(doc.slug) ?? zip
    for (const p of doc.pages) folder.file(pageFilename(p.order, p.slug), p.mdx)
  }
  const buffer = await zip.generateAsync({ type: 'nodebuffer' })

  const key = downloadKey(session.user.id, 'CATEGORY', category.slug)
  await uploadObject(key, buffer, 'application/zip')

  await prisma.download.create({
    data: {
      userId: session.user.id,
      kind: 'CATEGORY',
      targetId: category.id,
      s3Key: key,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  })
  await prisma.auditLog.create({
    data: {
      actorId: session.user.id,
      action: 'download.category',
      entity: 'Category',
      entityId: category.id,
    },
  })
  await captureEvent('download', session.user.id, { kind: 'CATEGORY', categoryId: category.id })

  const url = await signedDownloadUrl(key, `${category.slug}.zip`)
  redirect(url)
}
