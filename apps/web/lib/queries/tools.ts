import { prisma } from '@docshub/database'
import type { AiToolCategory, PricingModel } from '@docshub/shared'

export interface ToolFilters {
  category?: AiToolCategory
  pricing?: PricingModel
}

/** Published AI tools, newest first, optionally filtered by category and pricing. */
export async function getTools(filters: ToolFilters = {}) {
  return prisma.aiTool.findMany({
    where: {
      status: 'PUBLISHED',
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.pricing ? { pricingModel: filters.pricing } : {}),
    },
    orderBy: [{ releaseDate: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
  })
}

export async function getToolBySlug(slug: string) {
  return prisma.aiTool.findFirst({ where: { slug, status: 'PUBLISHED' } })
}
