// Unit tests for the content-ingestion helpers (scripts/content/lib/extract.mjs).
// These pure functions back the whole pipeline: ingest → registry → import → search.
import { describe, it, expect } from 'vitest'
import {
  slugify,
  humanize,
  extractTitle,
  extractHeadings,
  extractSummary,
  wordCount,
  readingTimeMinutes,
  detectType,
  detectDifficulty,
  deriveTags,
  chapterOrder,
  pageSlugWithin,
} from '../../../scripts/content/lib/extract.mjs'

describe('slugify', () => {
  it('lowercases, replaces non-alphanumerics, trims and collapses dashes', () => {
    expect(slugify('AWS-MERN Mastery')).toBe('aws-mern-mastery')
    expect(slugify('  Docker & Kubernetes!  ')).toBe('docker-kubernetes')
    expect(slugify('claude mastery')).toBe('claude-mastery')
    expect(slugify("It's a Test")).toBe('its-a-test')
  })
})

describe('humanize', () => {
  it('turns a kebab/extension filename into a title', () => {
    expect(humanize('module-08-networking')).toBe('Module 08 Networking')
    expect(humanize('installing-docker.md')).toBe('Installing Docker')
  })
})

describe('extractTitle / extractHeadings', () => {
  it('reads the first H1 and all headings', () => {
    const md = '# Docker Networking\n\n## Bridge\n\ntext\n\n### Commands'
    expect(extractTitle(md)).toBe('Docker Networking')
    expect(extractTitle('no heading here')).toBeNull()
    const h = extractHeadings(md)
    expect(h).toHaveLength(3)
    expect(h[0]).toEqual({ level: 1, text: 'Docker Networking' })
    expect(h[2]).toEqual({ level: 3, text: 'Commands' })
  })
})

describe('wordCount / extractSummary / readingTimeMinutes', () => {
  it('ignores fenced code in word counts', () => {
    const md = 'one two three\n\n```bash\nrm -rf this should not count\n```'
    expect(wordCount(md)).toBe(3)
  })
  it('reading time is at least 1 minute and rounds at ~200wpm', () => {
    expect(readingTimeMinutes(0)).toBe(1)
    expect(readingTimeMinutes(100)).toBe(1)
    expect(readingTimeMinutes(500)).toBe(3)
  })
  it('summary skips the H1 and truncates long text', () => {
    expect(extractSummary('# Title\n\nA short intro.')).toBe('A short intro.')
    expect(extractSummary('# T\n\n' + 'word '.repeat(100)).endsWith('…')).toBe(true)
  })
})

describe('detectType', () => {
  it('classifies by path/filename, most specific first', () => {
    expect(detectType('docker/cheatsheets/networking.md')).toBe('cheatsheet')
    expect(detectType('docker/interview-preparation/q1.md')).toBe('reference')
    expect(detectType('docker/roadmap/README.md')).toBe('reference')
    expect(detectType('docker/module-01/labs/lab-01-beginner.md')).toBe('tutorial')
    expect(detectType('system-design/01-parking-lot/class-diagram.md')).toBe('reference')
    expect(detectType('docker/module-08-networking/README.md')).toBe('documentation')
  })
})

describe('detectDifficulty', () => {
  it('uses explicit tokens then module numbering then default', () => {
    expect(detectDifficulty('x/getting-started.md')).toBe('beginner')
    expect(detectDifficulty('x/production-hardening.md')).toBe('advanced')
    expect(detectDifficulty('x/intermediate/y.md')).toBe('intermediate')
    expect(detectDifficulty('docker/module-03-architecture/README.md')).toBe('beginner')
    expect(detectDifficulty('docker/module-10-registries/README.md')).toBe('intermediate')
    expect(detectDifficulty('docker/module-18-cicd/README.md')).toBe('advanced')
    expect(detectDifficulty('misc/notes.md')).toBe('beginner')
  })
})

describe('deriveTags', () => {
  it('derives tags from path + headings, excluding stopwords/short/numeric', () => {
    const tags = deriveTags('docker-course/module-08-networking/README.md', [
      { level: 1, text: 'Docker Networking' },
      { level: 2, text: 'Folder Structure' }, // structural noise → excluded
    ])
    expect(tags).toContain('docker')
    expect(tags).toContain('networking')
    expect(tags).not.toContain('folder')
    expect(tags).not.toContain('module')
    expect(tags.every((t) => t.length >= 3)).toBe(true)
  })
})

describe('chapterOrder', () => {
  it('orders numbered modules by number, named folders last', () => {
    expect(chapterOrder('module-08-networking')).toBe(8)
    expect(chapterOrder('part-20-roadmap')).toBe(20)
    expect(chapterOrder('cheatsheets')).toBe(900)
  })
})

describe('pageSlugWithin', () => {
  it('strips the collection prefix and flattens nested paths to one segment', () => {
    expect(pageSlugWithin('docker-course', 'docker-course/module-08-networking')).toBe(
      'module-08-networking',
    )
    expect(
      pageSlugWithin('docker-course', 'docker-course/module-08-networking/labs/lab-01-beginner'),
    ).toBe('module-08-networking-labs-lab-01-beginner')
    expect(pageSlugWithin('docker-course', 'docker-course')).toBe('index')
  })
})
