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
      className="border-border hover:border-accent block h-full rounded-lg border p-5"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="font-medium">{tool.name}</p>
        <span className="bg-surface text-muted rounded-full px-2 py-0.5 text-xs">
          {pricingLabel(tool.pricingModel, tool.priceFrom)}
        </span>
      </div>
      <p className="text-muted mt-1 text-xs">{titleCase(tool.category)}</p>
      <p className="mt-2 line-clamp-2 text-sm">{tool.description}</p>
      {tool.latestModel ? (
        <p className="text-muted mt-3 text-xs">Latest: {tool.latestModel}</p>
      ) : null}
    </Link>
  )
}
