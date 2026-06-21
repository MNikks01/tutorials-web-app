export const ROLES = ['GUEST', 'USER', 'SUBSCRIBER', 'EDITOR', 'ADMIN'] as const
export type Role = (typeof ROLES)[number]

export const CONTENT_STATUS = ['DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED'] as const
export type ContentStatus = (typeof CONTENT_STATUS)[number]

export const AI_TOOL_CATEGORIES = [
  'CHATBOTS',
  'CODING',
  'DESIGN',
  'VIDEO',
  'AUDIO',
  'RESEARCH',
  'PRODUCTIVITY',
  'AGENTS',
  'MCP',
  'AUTOMATION',
  'SEARCH',
  'WRITING',
] as const
export type AiToolCategory = (typeof AI_TOOL_CATEGORIES)[number]

export const PRICING_MODELS = ['FREE', 'FREEMIUM', 'PAID'] as const
export type PricingModel = (typeof PRICING_MODELS)[number]

export const DOWNLOAD_KINDS = ['PAGE', 'DOC', 'CATEGORY', 'BUNDLE'] as const
export type DownloadKind = (typeof DOWNLOAD_KINDS)[number]

/** Role hierarchy for RBAC checks (higher index = more privilege). */
export const ROLE_RANK: Record<Role, number> = {
  GUEST: 0,
  USER: 1,
  SUBSCRIBER: 2,
  EDITOR: 3,
  ADMIN: 4,
}
