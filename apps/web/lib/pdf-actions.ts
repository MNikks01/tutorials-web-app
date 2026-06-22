'use server'

import { redirect } from 'next/navigation'
import { prisma } from '@docshub/database'
import { auth } from '@/auth'
import { signedDownloadUrl } from '@/lib/storage'
import { getPdfById } from '@/lib/pdf-assets'
import { captureEvent } from '@/lib/analytics'

/**
 * Issue a short-lived signed URL for a course PDF. Single-file downloads are a free feature
 * (matching `canDownloadKind('PAGE')`), but require sign-in so the download is recorded/audited.
 */
export async function requestPdf(assetId: string) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const asset = getPdfById(assetId)
  if (!asset) redirect('/docs')

  await prisma.download.create({
    data: {
      userId: session.user.id,
      kind: 'PAGE',
      targetId: asset.id,
      s3Key: asset.s3Key,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  })
  await prisma.auditLog.create({
    data: { actorId: session.user.id, action: 'download.pdf', entity: 'Pdf', entityId: asset.id },
  })
  await captureEvent('download', session.user.id, { kind: 'PDF', assetId: asset.id })

  const url = await signedDownloadUrl(asset.s3Key, asset.filename)
  redirect(url)
}
