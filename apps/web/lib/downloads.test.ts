import { describe, it, expect } from 'vitest'
import { canDownloadKind, downloadKey } from './downloads'

const free = { plan: 'FREE', status: 'ACTIVE' } as const
const pro = { plan: 'PRO', status: 'ACTIVE' } as const
const pastDue = { plan: 'PRO', status: 'PAST_DUE' } as const

describe('canDownloadKind', () => {
  it('allows single-page downloads for everyone', () => {
    expect(canDownloadKind('PAGE', free)).toBe(true)
    expect(canDownloadKind('PAGE', pro)).toBe(true)
  })
  it('requires active Pro for doc/category/bundle', () => {
    for (const kind of ['DOC', 'CATEGORY', 'BUNDLE'] as const) {
      expect(canDownloadKind(kind, free)).toBe(false)
      expect(canDownloadKind(kind, pastDue)).toBe(false)
      expect(canDownloadKind(kind, pro)).toBe(true)
    }
  })
})

describe('downloadKey', () => {
  it('namespaces by user + kind and sanitizes the slug', () => {
    const key = downloadKey('user1', 'DOC', 'docker/setup')
    expect(key).toMatch(/^downloads\/user1\/doc\/docker-setup-\d+\.zip$/)
  })
})
