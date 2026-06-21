import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let client: S3Client | null = null

function getClient(): S3Client {
  if (!client) {
    const accessKeyId = process.env.S3_ACCESS_KEY_ID
    const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY
    if (!accessKeyId || !secretAccessKey) throw new Error('S3 credentials are not configured')
    const endpoint = process.env.S3_ENDPOINT
    client = new S3Client({
      region: process.env.S3_REGION ?? 'us-east-1',
      ...(endpoint ? { endpoint, forcePathStyle: true } : {}),
      credentials: { accessKeyId, secretAccessKey },
    })
  }
  return client
}

function bucket(): string {
  const b = process.env.S3_BUCKET
  if (!b) throw new Error('S3_BUCKET is not configured')
  return b
}

export interface PresignedUpload {
  uploadUrl: string
  publicUrl: string
  key: string
}

/** Presigned PUT URL for a direct browser upload of a media asset, plus its public URL. */
export async function presignUpload(
  key: string,
  contentType: string,
  expiresIn = 300,
): Promise<PresignedUpload> {
  const command = new PutObjectCommand({ Bucket: bucket(), Key: key, ContentType: contentType })
  const uploadUrl = await getSignedUrl(getClient(), command, { expiresIn })
  const base = process.env.S3_PUBLIC_URL ?? `${process.env.S3_ENDPOINT ?? ''}/${bucket()}`
  return { uploadUrl, publicUrl: `${base}/${key}`, key }
}
