import Link from 'next/link'
import { prisma } from '@docshub/database'
import { allowedTransitions } from '@docshub/shared'
import { createDoc, setDocStatus, createCategory, reindexSearch } from '@/lib/actions'

export const dynamic = 'force-dynamic'

export default async function DocsAdmin() {
  const [docs, categories] = await Promise.all([
    prisma.doc.findMany({ orderBy: { updatedAt: 'desc' }, include: { category: true } }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ])

  return (
    <div>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Docs</h1>
        <form action={reindexSearch}>
          <button
            type="submit"
            className="border-border hover:border-accent rounded-md border px-3 py-1.5 text-sm"
          >
            Reindex search
          </button>
        </form>
      </div>

      <form
        action={createCategory}
        className="border-border mt-6 flex flex-wrap items-end gap-3 rounded-lg border p-4"
      >
        <input
          name="name"
          required
          placeholder="New category name"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="border-border hover:border-accent rounded-md border px-4 py-2 text-sm"
        >
          Add category
        </button>
      </form>

      <form
        action={createDoc}
        className="border-border mt-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
      >
        <input
          name="title"
          required
          placeholder="Title"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        />
        <select
          name="categoryId"
          required
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm"
        >
          <option value="">Select category…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="summary"
          placeholder="Summary (optional)"
          className="border-border bg-bg rounded-md border px-3 py-2 text-sm sm:col-span-2"
        />
        <button
          type="submit"
          className="bg-accent text-accent-fg w-fit rounded-md px-4 py-2 text-sm font-medium"
        >
          Create doc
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
          {docs.map((doc) => (
            <tr key={doc.id} className="border-border border-t">
              <td className="py-2 font-medium">{doc.title}</td>
              <td className="text-muted">{doc.category.name}</td>
              <td>{doc.status}</td>
              <td className="flex flex-wrap items-center gap-1 py-2">
                <Link
                  href={`/docs/${doc.id}`}
                  className="border-border hover:border-accent rounded border px-2 py-1 text-xs"
                >
                  Edit
                </Link>
                {allowedTransitions(doc.status).map((target) => (
                  <form key={target} action={setDocStatus.bind(null, doc.id, target)}>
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
