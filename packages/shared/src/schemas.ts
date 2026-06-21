import { z } from 'zod'
import { AI_TOOL_CATEGORIES, PRICING_MODELS, DOWNLOAD_KINDS } from './constants'

export const paginationSchema = z.object({
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

export const searchQuerySchema = z.object({
  q: z.string().min(1).max(200),
  type: z.enum(['docs', 'guides', 'tools', 'posts']).optional(),
})

export const newsletterSchema = z.object({
  email: z.string().email(),
  source: z.string().optional(),
})

export const toolsQuerySchema = paginationSchema.extend({
  category: z.enum(AI_TOOL_CATEGORIES).optional(),
  pricing: z.enum(PRICING_MODELS).optional(),
})

export const requestDownloadSchema = z.object({
  kind: z.enum(DOWNLOAD_KINDS),
  targetId: z.string().min(1),
})

export const commentSchema = z.object({
  postId: z.string().min(1),
  body: z.string().min(1).max(5000),
  parentId: z.string().optional(),
})

export const readingProgressSchema = z.object({
  pageId: z.string().min(1),
  percent: z.number().int().min(0).max(100),
})

export type PaginationInput = z.infer<typeof paginationSchema>
export type ToolsQueryInput = z.infer<typeof toolsQuerySchema>
export type NewsletterInput = z.infer<typeof newsletterSchema>
