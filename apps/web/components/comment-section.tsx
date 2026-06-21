import Link from 'next/link'
import { addComment } from '@/lib/blog-actions'
import { buildCommentTree, type FlatComment, type CommentNode } from '@/lib/comments'

function CommentItem({ node }: { node: CommentNode }) {
  return (
    <li>
      <div className="border-border rounded-md border p-3">
        <p className="text-muted text-xs">
          {node.user.name ?? 'Anonymous'} · {node.createdAt.toLocaleDateString('en-US')}
        </p>
        <p className="mt-1 text-sm">{node.body}</p>
      </div>
      {node.replies.length > 0 ? (
        <ul className="border-border ml-4 mt-2 space-y-2 border-l pl-4">
          {node.replies.map((r) => (
            <CommentItem key={r.id} node={r} />
          ))}
        </ul>
      ) : null}
    </li>
  )
}

export function CommentSection({
  postId,
  slug,
  comments,
  isAuthed,
}: {
  postId: string
  slug: string
  comments: FlatComment[]
  isAuthed: boolean
}) {
  const tree = buildCommentTree(comments)

  return (
    <section className="mt-12">
      <h2 className="text-lg font-semibold">Comments ({comments.length})</h2>

      {isAuthed ? (
        <form action={addComment} className="mt-4">
          <input type="hidden" name="postId" value={postId} />
          <input type="hidden" name="slug" value={slug} />
          <label htmlFor="comment-body" className="sr-only">
            Your comment
          </label>
          <textarea
            id="comment-body"
            name="body"
            required
            rows={3}
            placeholder="Share your thoughts…"
            className="border-border bg-bg focus-visible:border-accent w-full rounded-md border px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="bg-accent text-accent-fg mt-2 rounded-md px-4 py-2 text-sm font-medium hover:opacity-90"
          >
            Post comment
          </button>
        </form>
      ) : (
        <p className="text-muted mt-4 text-sm">
          <Link href="/sign-in" className="text-accent hover:underline">
            Sign in
          </Link>{' '}
          to join the conversation.
        </p>
      )}

      {tree.length > 0 ? (
        <ul className="mt-6 space-y-3">
          {tree.map((node) => (
            <CommentItem key={node.id} node={node} />
          ))}
        </ul>
      ) : (
        <p className="text-muted mt-6 text-sm">No comments yet. Be the first.</p>
      )}
    </section>
  )
}
