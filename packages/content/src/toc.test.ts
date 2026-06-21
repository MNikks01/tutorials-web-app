import { describe, it, expect } from 'vitest'
import { extractToc } from './toc'

describe('extractToc', () => {
  it('extracts h2/h3 headings with slugified ids', () => {
    const md = `# Title\n\n## Getting Started\nbody\n\n### Install Docker\n`
    expect(extractToc(md)).toEqual([
      { depth: 2, text: 'Getting Started', id: 'getting-started' },
      { depth: 3, text: 'Install Docker', id: 'install-docker' },
    ])
  })

  it('ignores headings inside code fences', () => {
    const md = '## Real\n```\n## Fake heading in code\n```\n'
    expect(extractToc(md)).toEqual([{ depth: 2, text: 'Real', id: 'real' }])
  })
})
