import { describe, it, expect } from 'vitest'
import {
  buildSidebar,
  flattenPages,
  adjacentPages,
  type NavChapter,
  type NavPage,
} from './docs-nav'

const chapters: NavChapter[] = [
  { id: 'c2', title: 'CLI', slug: 'cli', order: 2 },
  { id: 'c1', title: 'Setup', slug: 'setup', order: 1 },
]

const pages: NavPage[] = [
  { id: 'p3', title: 'Run', slug: 'run', order: 1, chapterId: 'c2', isPremium: false },
  { id: 'p1', title: 'Intro', slug: 'intro', order: 1, chapterId: null, isPremium: false },
  { id: 'p2', title: 'Install', slug: 'install', order: 1, chapterId: 'c1', isPremium: false },
]

describe('buildSidebar', () => {
  it('orders loose pages first, then chapters by order', () => {
    const groups = buildSidebar(chapters, pages)
    expect(groups.map((g) => g.chapter?.slug ?? '∅')).toEqual(['∅', 'setup', 'cli'])
    expect(groups[1]!.pages.map((p) => p.slug)).toEqual(['install'])
  })
})

describe('flattenPages', () => {
  it('produces a single reading order', () => {
    expect(flattenPages(chapters, pages).map((p) => p.slug)).toEqual(['intro', 'install', 'run'])
  })
})

describe('adjacentPages', () => {
  const ordered = flattenPages(chapters, pages)
  it('finds prev/next in the middle', () => {
    const { prev, next } = adjacentPages(ordered, 'install')
    expect(prev?.slug).toBe('intro')
    expect(next?.slug).toBe('run')
  })
  it('returns null at the boundaries', () => {
    expect(adjacentPages(ordered, 'intro').prev).toBeNull()
    expect(adjacentPages(ordered, 'run').next).toBeNull()
  })
  it('returns nulls for an unknown slug', () => {
    expect(adjacentPages(ordered, 'nope')).toEqual({ prev: null, next: null })
  })
})
