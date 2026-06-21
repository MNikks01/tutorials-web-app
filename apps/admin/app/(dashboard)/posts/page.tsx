import { prisma } from '@docshub/database'
import { allowedTransitions } from '@docshub/shared'
import { createPost, setPostStatus } from '@/lib/actions'

export const dynamic = 'force-dynamic'

export default async function PostsAdmin() {
  const [posts, categories] = await Promise.all([
    prisma.post.findMany({ orderBy: { updatedAt: 'desc' }, include: { category: true } }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ])

  return (
    <div>
      <h1 className="text-2xl font-semibold">Posts</h1>

      <form action={createPost} className="border-border mt-6 grid gap-3 rounded-lg border p-4">
        <input
          name="title"
          required
          placeholder="Title"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <input
          name="excerpt"
          placeholder="Excerpt (optional)"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <select
          name="categoryId"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        >
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <textarea
          name="mdx"
          rows={4}
          placeholder="# Markdown content"
          className="border-border bg-bg rounded-md border px-3 py-2 font-mono text-sm"
        />
        <button
          type="submit"
          className="bg-accent text-accent-fg w-fit rounded-md px-4 py-2 text-sm font-medium"
        >
          Create post
        </button>
      </form>

      <table className="mt-8 w-full text-sm">
        <thead className="text-muted text-left text-xs">
          <tr>
            <th className="py-2">Title</th>
            <th>Category</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((post) => (
            <tr key={post.id} className="border-border border-t">
              <td className="py-2 font-medium">{post.title}</td>
              <td className="text-muted">{post.category?.name ?? '—'}</td>
              <td>{post.status}</td>
              <td className="flex flex-wrap gap-1 py-2">
                {allowedTransitions(post.status).map((target) => (
                  <form key={target} action={setPostStatus.bind(null, post.id, target)}>
                    <button
                      type="submit"
                      className="border-border hover:border-accent rounded border px-2 py-1 text-xs"
                    >
                      {target}
                    </button>
                  </form>
                ))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
