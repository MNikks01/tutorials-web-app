'use server'

import { prisma } from '@docshub/database'
import { slugify } from '@docshub/shared'
import { requireEditor } from './auth-guard'
import { presignUpload, type PresignedUpload } from './storage'

const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml']

/**
 * Issue a presigned PUT URL so the browser can upload a media asset directly to S3.
 * Editor-only; the content type is allowlisted and the action is audit-logged.
 */
export async function createMediaUpload(
  filename: string,
  contentType: string,
): Promise<PresignedUpload | { error: string }> {
  const user = await requireEditor()
  if (!ALLOWED.includes(contentType)) return { error: 'Unsupported file type' }

  const ext = filename.includes('.') ? filename.split('.').pop() : 'bin'
  const base = slugify(filename.replace(/\.[^.]+$/, '')) || 'asset'
  const key = `media/${user.id}/${Date.now()}-${base}.${ext}`

  const presigned = await presignUpload(key, contentType)
  await prisma.auditLog.create({
    data: { actorId: user.id, action: 'media.upload', entity: 'Media', entityId: key },
  })
  return presigned
}
