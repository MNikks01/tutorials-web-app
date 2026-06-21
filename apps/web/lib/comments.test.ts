import { describe, it, expect } from 'vitest'
import { buildCommentTree, type FlatComment } from './comments'

const mk = (id: string, parentId: string | null): FlatComment => ({
  id,
  parentId,
  body: id,
  createdAt: new Date(),
  user: { name: 'U', image: null },
})

describe('buildCommentTree', () => {
  it('nests replies under their parents', () => {
    const tree = buildCommentTree([mk('a', null), mk('b', 'a'), mk('c', 'a'), mk('d', null)])
    expect(tree.map((n) => n.id)).toEqual(['a', 'd'])
    expect(tree[0]!.replies.map((n) => n.id)).toEqual(['b', 'c'])
  })
  it('treats comments with a missing parent as roots', () => {
    const tree = buildCommentTree([mk('x', 'ghost')])
    expect(tree.map((n) => n.id)).toEqual(['x'])
  })
})
