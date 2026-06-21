import { Worker, type ConnectionOptions } from 'bullmq'
import { Resend } from 'resend'
import { EMAIL_QUEUE, getConnection, type EmailJob } from './queue'

/**
 * Email worker. Run as a separate process (`pnpm --filter @docshub/jobs worker`) or container.
 * BullMQ provides retries/backoff (configured on the queue). Idempotent: re-running a job just
 * resends; Resend dedupes recent identical sends.
 */
const connection = getConnection()
if (!connection) {
  console.error('REDIS_URL is not set — worker cannot start')
  process.exit(1)
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null
const from = process.env.EMAIL_FROM ?? 'noreply@docshub.local'

const worker = new Worker<EmailJob>(
  EMAIL_QUEUE,
  async (job) => {
    if (!resend) throw new Error('RESEND_API_KEY is not set')
    const { to, subject, html } = job.data
    const { error } = await resend.emails.send({ from, to, subject, html })
    if (error) throw new Error(error.message)
  },
  { connection: connection as unknown as ConnectionOptions, concurrency: 5 },
)

worker.on('completed', (job) => console.warn(`email job ${job.id} sent`))
worker.on('failed', (job, err) => console.error(`email job ${job?.id} failed: ${err.message}`))

async function shutdown() {
  await worker.close()
  process.exit(0)
}
process.on('SIGTERM', shutdown)
process.on('SIGINT', shutdown)

console.warn('📬 Email worker started')
