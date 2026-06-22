import { Link } from '@/i18n/navigation'
import { pricingLabel, titleCase } from '@/lib/tools-format'
import type { PricingModel } from '@docshub/shared'

interface ToolCardProps {
  slug: string
  name: string
  description: string
  category: string
  pricingModel: PricingModel
  priceFrom: number | null
  latestModel: string | null
}

export function ToolCard(tool: ToolCardProps) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className="border-border bg-surface-2 hover:border-border-strong block h-full rounded-xl border p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-fg font-semibold">{tool.name}</p>
        <span className="border-border text-fg-muted rounded-full border px-2 py-0.5 text-xs">
          {pricingLabel(tool.pricingModel, tool.priceFrom)}
        </span>
      </div>
      <p className="text-accent mt-1 text-xs font-medium">{titleCase(tool.category)}</p>
      <p className="text-fg-muted mt-2 line-clamp-2 text-sm leading-relaxed">{tool.description}</p>
      {tool.latestModel ? (
        <p className="text-fg-subtle mt-3 text-xs">Latest: {tool.latestModel}</p>
      ) : null}
    </Link>
  )
}
