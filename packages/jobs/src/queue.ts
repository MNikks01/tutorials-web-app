import { Queue, type ConnectionOptions } from 'bullmq'
import IORedis from 'ioredis'

export const EMAIL_QUEUE = 'email'

export interface EmailJob {
  to: string
  subject: string
  html: string
}

let connection: IORedis | null = null
let emailQueue: Queue | null = null
let resolved = false

/** Shared Redis connection (BullMQ requires maxRetriesPerRequest: null). Null when unconfigured. */
export function getConnection(): IORedis | null {
  if (!resolved) {
    resolved = true
    const url = process.env.REDIS_URL
    if (url) connection = new IORedis(url, { maxRetriesPerRequest: null })
  }
  return connection
}

function getEmailQueue(): Queue | null {
  if (emailQueue) return emailQueue
  const conn = getConnection()
  if (!conn) return null
  // ioredis instance is a valid ConnectionOptions; cast bridges a types version-skew.
  emailQueue = new Queue<EmailJob>(EMAIL_QUEUE, {
    connection: conn as unknown as ConnectionOptions,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 5000 },
      removeOnComplete: 1000,
      removeOnFail: 5000,
    },
  })
  return emailQueue
}

/**
 * Enqueue a transactional email. Returns true if it was queued, false if no Redis is configured
 * (the caller should then fall back to a direct send).
 */
export async function enqueueEmail(job: EmailJob): Promise<boolean> {
  const queue = getEmailQueue()
  if (!queue) return false
  await queue.add('send', job)
  return true
}
