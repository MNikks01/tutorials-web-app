import { describe, it, expect } from 'vitest'
import { slugify, readingTime, formatPrice } from './utils'

describe('slugify', () => {
  it('lowercases and hyphenates', () => {
    expect(slugify('Getting Started with Docker')).toBe('getting-started-with-docker')
  })
  it('strips punctuation and collapses separators', () => {
    expect(slugify('  Hello, World!!  ')).toBe('hello-world')
    expect(slugify('a / b -- c')).toBe('a-b-c')
  })
})

describe('readingTime', () => {
  it('returns at least 1 minute', () => {
    expect(readingTime('a few words')).toBe(1)
  })
  it('scales at ~200 words per minute', () => {
    expect(readingTime(Array.from({ length: 400 }, () => 'word').join(' '))).toBe(2)
  })
})

describe('formatPrice', () => {
  it('formats minor units as USD', () => {
    expect(formatPrice(2000)).toBe('$20.00')
    expect(formatPrice(999)).toBe('$9.99')
  })
})
