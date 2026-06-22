import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'

let client: S3Client | null = null

/** Lazy S3 client — no credentials needed at build time. Supports MinIO via S3_ENDPOINT. */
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

/** Create the configured bucket if it doesn't exist (idempotent; used by upload scripts). */
export async function ensureBucket(): Promise<void> {
  const b = bucket()
  try {
    await getClient().send(new HeadBucketCommand({ Bucket: b }))
  } catch {
    await getClient().send(new CreateBucketCommand({ Bucket: b }))
  }
}

export async function uploadObject(
  key: string,
  body: Buffer | Uint8Array | string,
  contentType: string,
): Promise<void> {
  await getClient().send(
    new PutObjectCommand({ Bucket: bucket(), Key: key, Body: body, ContentType: contentType }),
  )
}

/** Short-lived signed URL that forces a download with the given filename. */
export async function signedDownloadUrl(
  key: string,
  filename: string,
  expiresIn = 300,
): Promise<string> {
  const command = new GetObjectCommand({
    Bucket: bucket(),
    Key: key,
    ResponseContentDisposition: `attachment; filename="${filename}"`,
  })
  return getSignedUrl(getClient(), command, { expiresIn })
}
