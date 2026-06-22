import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@docshub/database'
import { allowedTransitions } from '@docshub/shared'
import {
  updateDoc,
  deleteDoc,
  createPage,
  updatePage,
  setPageStatus,
  deletePage,
  uploadPageMarkdown,
} from '@/lib/actions'

export const dynamic = 'force-dynamic'

const input = 'border-border bg-bg rounded-md border px-3 py-2 text-sm'
const btn = 'border-border hover:border-accent rounded border px-2 py-1 text-xs'

export default async function DocDetailAdmin({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const [doc, categories] = await Promise.all([
    prisma.doc.findUnique({
      where: { id },
      include: {
        category: true,
        pages: { where: { deletedAt: null }, orderBy: { order: 'asc' } },
      },
    }),
    prisma.category.findMany({ orderBy: { name: 'asc' } }),
  ])
  if (!doc) notFound()

  return (
    <div>
      <Link href="/docs" className="text-muted text-sm hover:underline">
        ← All docs
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">{doc.title}</h1>
      <p className="text-muted text-sm">
        /docs/{doc.slug} · {doc.status} · {doc.pages.length} pages
      </p>

      {/* Metadata */}
      <form
        action={updateDoc.bind(null, doc.id)}
        className="border-border mt-6 grid gap-3 rounded-lg border p-4 sm:grid-cols-2"
      >
        <input name="title" required defaultValue={doc.title} className={input} />
        <select name="categoryId" required defaultValue={doc.categoryId} className={input}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="summary"
          placeholder="Summary"
          defaultValue={doc.summary ?? ''}
          className={`${input} sm:col-span-2`}
        />
        <button
          type="submit"
          className="bg-accent text-accent-fg w-fit rounded-md px-4 py-2 text-sm font-medium"
        >
          Save metadata
        </button>
      </form>

      <form action={deleteDoc.bind(null, doc.id)} className="mt-3">
        <button type="submit" className="text-xs text-red-600 hover:underline">
          Archive (soft-delete) this doc
        </button>
      </form>

      {/* Pages */}
      <h2 className="mt-10 text-lg font-semibold">Pages</h2>
      <ul className="mt-3 space-y-2">
        {doc.pages.map((p) => (
          <li key={p.id} className="border-border rounded-md border">
            <details>
              <summary className="flex cursor-pointer items-center justify-between px-3 py-2 text-sm">
                <span className="font-medium">{p.title}</span>
                <span className="text-muted text-xs">{p.status}</span>
              </summary>
              <div className="border-border space-y-3 border-t p-3">
                <form action={updatePage.bind(null, p.id, doc.id)} className="space-y-2">
                  <input
                    name="title"
                    required
                    defaultValue={p.title}
                    className={`${input} w-full`}
                  />
                  <textarea
                    name="mdx"
                    defaultValue={p.mdx}
                    rows={10}
                    className={`${input} w-full font-mono`}
                  />
                  <button
                    type="submit"
                    className="bg-accent text-accent-fg rounded-md px-3 py-1.5 text-sm"
                  >
                    Save page
                  </button>
                </form>
                <div className="flex flex-wrap items-center gap-1">
                  {allowedTransitions(p.status).map((target) => (
                    <form key={target} action={setPageStatus.bind(null, p.id, doc.id, target)}>
                      <button type="submit" className={btn}>
                        {target}
                      </button>
                    </form>
                  ))}
                  <form action={deletePage.bind(null, p.id, doc.id)}>
                    <button type="submit" className={`${btn} text-red-600`}>
                      Delete
                    </button>
                  </form>
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>

      {/* Upload a Markdown file as a page */}
      <form
        action={uploadPageMarkdown.bind(null, doc.id)}
        className="border-border mt-6 flex flex-wrap items-center gap-3 rounded-lg border p-4"
      >
        <input
          type="file"
          name="file"
          accept=".md,.mdx,text/markdown"
          required
          className="text-sm"
        />
        <button
          type="submit"
          className="border-border hover:border-accent rounded-md border px-4 py-2 text-sm"
        >
          Upload Markdown
        </button>
      </form>

      {/* New page */}
      <form
        action={createPage.bind(null, doc.id)}
        className="border-border mt-6 grid gap-3 rounded-lg border p-4"
      >
        <input name="title" required placeholder="New page title" className={input} />
        <textarea name="mdx" placeholder="# Markdown…" rows={4} className={`${input} font-mono`} />
        <button
          type="submit"
          className="bg-accent text-accent-fg w-fit rounded-md px-4 py-2 text-sm font-medium"
        >
          Add page
        </button>
      </form>
    </div>
  )
}
