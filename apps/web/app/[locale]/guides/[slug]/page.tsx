import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { extractToc } from '@docshub/content'
import { canReadPremium } from '@docshub/shared'
import { getGuideBySlug } from '@/lib/queries/guides'
import { getCurrentPlan } from '@/lib/current-user'
import { titleCase } from '@/lib/tools-format'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { MarkdownContent } from '@/components/markdown'
import { DocToc } from '@/components/doc-toc'
import { ReadingProgress } from '@/components/reading-progress'
import { Paywall } from '@/components/paywall'

export const dynamic = 'force-dynamic'

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const guide = await getGuideBySlug(slug)
  if (!guide) return { title: 'Not found' }
  return {
    title: `${guide.title} · Guides`,
    description:
      (guide.seo as { description?: string } | null)?.description ?? guide.summary ?? undefined,
    alternates: { canonical: `/guides/${slug}` },
  }
}

export default async function GuidePage({ params }: { params: Params }) {
  const { slug } = await params
  const [guide, plan] = await Promise.all([getGuideBySlug(slug), getCurrentPlan()])
  if (!guide) notFound()

  const toc = extractToc(guide.mdx)
  const locked = guide.isPremium && !canReadPremium(plan)

  return (
    <>
      <ReadingProgress />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-8 lg:grid-cols-[minmax(0,1fr)_14rem]">
        <article className="min-w-0">
          <Breadcrumbs
            items={[
              { label: 'Guides', href: '/guides' },
              ...(guide.category ? [{ label: guide.category.name }] : []),
              { label: guide.title },
            ]}
          />
          <h1 className="mt-4 text-3xl font-bold tracking-tight">{guide.title}</h1>
          <p className="text-muted mt-1 text-sm">
            {titleCase(guide.difficulty)}
            {guide.isPremium ? ' · Premium' : ''}
          </p>
          {guide.summary ? <p className="text-muted mt-2">{guide.summary}</p> : null}

          <div className="mt-8 max-w-prose">
            {locked ? <Paywall /> : <MarkdownContent source={guide.mdx} />}
          </div>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-20">
            <DocToc items={toc} />
          </div>
        </aside>
      </div>
    </>
  )
}
