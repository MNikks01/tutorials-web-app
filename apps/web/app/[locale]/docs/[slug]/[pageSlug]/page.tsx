import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { notFound } from 'next/navigation'
import { extractToc } from '@docshub/content'
import { canReadPremium, canDownloadBundle } from '@docshub/shared'
import { getDocBySlug, getPage } from '@/lib/queries/docs'
import { getCurrentPlan, getCurrentUser } from '@/lib/current-user'
import { isPageComplete } from '@/lib/queries/courses'
import { buildSidebar, flattenPages, adjacentPages } from '@/lib/docs-nav'
import { DocSidebar } from '@/components/doc-sidebar'
import { DocToc } from '@/components/doc-toc'
import { DocsMobileNav } from '@/components/docs-mobile-nav'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { MarkdownContent } from '@/components/markdown'
import { ReadingProgress } from '@/components/reading-progress'
import { Paywall } from '@/components/paywall'
import { DownloadControls } from '@/components/download-controls'
import { MarkComplete } from '@/components/mark-complete'
import { PdfDownloads } from '@/components/pdf-downloads'

export const dynamic = 'force-dynamic'

type Params = Promise<{ slug: string; pageSlug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug, pageSlug } = await params
  const page = await getPage(slug, pageSlug)
  if (!page) return { title: 'Not found' }
  return {
    title: `${page.title} · ${page.doc.title}`,
    description: (page.seo as { description?: string } | null)?.description ?? undefined,
    alternates: { canonical: `/docs/${slug}/${pageSlug}` },
  }
}

export default async function DocPage({ params }: { params: Params }) {
  const { slug, pageSlug } = await params
  const [data, page, plan, user] = await Promise.all([
    getDocBySlug(slug),
    getPage(slug, pageSlug),
    getCurrentPlan(),
    getCurrentUser(),
  ])
  if (!data || !page) notFound()

  const completed = await isPageComplete(page.id, user?.id ?? null)

  const groups = buildSidebar(data.chapters, data.pages)
  const ordered = flattenPages(data.chapters, data.pages)
  const { prev, next } = adjacentPages(ordered, pageSlug)
  const toc = extractToc(page.mdx)
  const locked = page.isPremium && !canReadPremium(plan)

  return (
    <>
      <ReadingProgress />
      <DocsMobileNav
        docTitle={data.doc.title}
        docSlug={slug}
        groups={groups}
        activeSlug={pageSlug}
        toc={toc}
      />
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-8 md:grid-cols-[15rem_minmax(0,1fr)] md:gap-10 lg:grid-cols-[16rem_minmax(0,1fr)_14rem]">
        {/* Left sidebar — navigation, divided + independently scrollable (tablet two-pane: md+) */}
        <aside className="border-border hidden md:block md:border-r md:pr-5">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pb-8">
            <DocSidebar
              docTitle={data.doc.title}
              docSlug={slug}
              groups={groups}
              activeSlug={pageSlug}
            />
          </div>
        </aside>

        {/* Content */}
        <article className="min-w-0 lg:px-2">
          <Breadcrumbs
            items={[
              { label: 'Docs', href: '/docs' },
              { label: data.doc.category.name },
              { label: data.doc.title, href: `/docs/${slug}` },
              { label: page.title },
            ]}
          />
          <h1 className="text-fg mt-4 text-4xl font-bold tracking-tight">{page.title}</h1>
          <p className="text-fg-subtle mt-2 text-sm">{page.readingTime} min read</p>

          <div className="mt-4">
            <DownloadControls
              docId={data.doc.id}
              docSlug={slug}
              pageSlug={pageSlug}
              locked={locked}
              canBundle={canDownloadBundle(plan)}
            />
          </div>

          <div className="mt-8 max-w-prose">
            {locked ? <Paywall /> : <MarkdownContent source={page.mdx} />}
          </div>

          {/* Completion */}
          {!locked ? (
            <div className="border-border mt-12 flex items-center gap-3 border-t pt-6">
              <MarkComplete pageId={page.id} initialComplete={completed} />
              <span className="text-muted text-sm">Track your progress across this course.</span>
            </div>
          ) : null}

          {/* Course PDF downloads (only renders when this course has any) */}
          <PdfDownloads docSlug={slug} />

          {/* Prev / next */}
          <nav
            aria-label="Pager"
            className="border-border mt-12 flex items-center justify-between gap-4 border-t pt-6"
          >
            {prev ? (
              <Link
                href={`/docs/${slug}/${prev.slug}`}
                className="border-border hover:border-accent rounded-md border p-3 text-sm"
              >
                <span className="text-muted block text-xs">← Previous</span>
                {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next ? (
              <Link
                href={`/docs/${slug}/${next.slug}`}
                className="border-border hover:border-accent rounded-md border p-3 text-right text-sm"
              >
                <span className="text-muted block text-xs">Next →</span>
                {next.title}
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </article>

        {/* Right sidebar — context (TOC), visually distinct from the left rail */}
        <aside className="hidden lg:block">
          <div className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto pb-8">
            <DocToc items={toc} />
          </div>
        </aside>
      </div>
    </>
  )
}
