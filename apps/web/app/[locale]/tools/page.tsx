import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { AI_TOOL_CATEGORIES, PRICING_MODELS } from '@docshub/shared'
import type { AiToolCategory, PricingModel } from '@docshub/shared'
import { getTools } from '@/lib/queries/tools'
import { titleCase } from '@/lib/tools-format'
import { ToolCard } from '@/components/tool-card'
import { Breadcrumbs } from '@/components/breadcrumbs'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'AI Tools Directory',
  description:
    'A categorized directory of AI tools — chatbots, coding, agents, MCP, and more — with pricing and latest models.',
  alternates: { canonical: '/tools' },
}

function buildHref(params: { category?: string; pricing?: string }): string {
  const sp = new URLSearchParams()
  if (params.category) sp.set('category', params.category)
  if (params.pricing) sp.set('pricing', params.pricing)
  const q = sp.toString()
  return q ? `/tools?${q}` : '/tools'
}

function chipClass(active: boolean): string {
  return [
    'rounded-full border px-3 py-1 text-sm',
    active ? 'border-accent text-fg' : 'border-border text-muted hover:text-fg',
  ].join(' ')
}

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; pricing?: string }>
}) {
  const sp = await searchParams
  const category = AI_TOOL_CATEGORIES.includes(sp.category as AiToolCategory)
    ? (sp.category as AiToolCategory)
    : undefined
  const pricing = PRICING_MODELS.includes(sp.pricing as PricingModel)
    ? (sp.pricing as PricingModel)
    : undefined

  const tools = await getTools({ category, pricing })

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'AI Tools' }]} />
      <h1 className="mt-4 text-3xl font-bold">AI Tools Directory</h1>
      <p className="text-muted mt-2">Browse AI tools by category and pricing.</p>

      {/* Category filter */}
      <nav aria-label="Filter by category" className="mt-6 flex flex-wrap gap-2">
        <Link href={buildHref({ pricing })} className={chipClass(!category)}>
          All
        </Link>
        {AI_TOOL_CATEGORIES.map((c) => (
          <Link
            key={c}
            href={buildHref({ category: c, pricing })}
            className={chipClass(category === c)}
          >
            {titleCase(c)}
          </Link>
        ))}
      </nav>

      {/* Pricing filter */}
      <nav aria-label="Filter by pricing" className="mt-3 flex flex-wrap gap-2">
        <Link href={buildHref({ category })} className={chipClass(!pricing)}>
          Any price
        </Link>
        {PRICING_MODELS.map((p) => (
          <Link
            key={p}
            href={buildHref({ category, pricing: p })}
            className={chipClass(pricing === p)}
          >
            {titleCase(p)}
          </Link>
        ))}
      </nav>

      {tools.length === 0 ? (
        <p className="text-muted mt-10">No tools match these filters yet.</p>
      ) : (
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tools.map((tool) => (
            <li key={tool.id}>
              <ToolCard
                slug={tool.slug}
                name={tool.name}
                description={tool.description}
                category={tool.category}
                pricingModel={tool.pricingModel}
                priceFrom={tool.priceFrom}
                latestModel={tool.latestModel}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
