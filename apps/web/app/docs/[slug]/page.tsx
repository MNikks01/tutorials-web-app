import { notFound, redirect } from 'next/navigation'
import { getDocBySlug } from '@/lib/queries/docs'
import { flattenPages } from '@/lib/docs-nav'

export const dynamic = 'force-dynamic'

/** Doc landing: jump to the first page in reading order. */
export default async function DocOverviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getDocBySlug(slug)
  if (!data) notFound()

  const ordered = flattenPages(data.chapters, data.pages)
  if (ordered.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">{data.doc.title}</h1>
        <p className="text-muted mt-2">This documentation has no published pages yet.</p>
      </div>
    )
  }
  redirect(`/docs/${slug}/${ordered[0]!.slug}`)
}
