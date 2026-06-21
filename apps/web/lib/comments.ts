export interface FlatComment {
  id: string
  parentId: string | null
  body: string
  createdAt: Date
  user: { name: string | null; image: string | null }
}

export interface CommentNode extends FlatComment {
  replies: CommentNode[]
}

/**
 * Nest a flat, chronologically-ordered comment list into a reply tree. Comments whose parent
 * is missing (or null) become roots. Original order is preserved within each level.
 */
export function buildCommentTree(comments: FlatComment[]): CommentNode[] {
  const nodes = new Map<string, CommentNode>()
  for (const c of comments) nodes.set(c.id, { ...c, replies: [] })

  const roots: CommentNode[] = []
  for (const c of comments) {
    const node = nodes.get(c.id)!
    const parent = c.parentId ? nodes.get(c.parentId) : undefined
    if (parent) parent.replies.push(node)
    else roots.push(node)
  }
  return roots
}
