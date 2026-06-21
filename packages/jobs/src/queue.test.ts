import { describe, it, expect, beforeAll } from 'vitest'
import { enqueueEmail } from './queue'

describe('enqueueEmail', () => {
  beforeAll(() => {
    delete process.env.REDIS_URL
  })

  it('returns false (caller falls back to direct send) when Redis is not configured', async () => {
    const queued = await enqueueEmail({ to: 'a@b.io', subject: 'Hi', html: '<p>Hi</p>' })
    expect(queued).toBe(false)
  })
})
