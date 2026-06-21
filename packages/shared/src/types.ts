import type { Role, ContentStatus } from './constants'

export interface SessionUser {
  id: string
  email: string
  name: string | null
  image: string | null
  role: Role
}

export interface Plan {
  plan: 'FREE' | 'PRO'
  status: 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED'
}

export interface Paginated<T> {
  items: T[]
  nextCursor: string | null
}

export interface ApiError {
  error: {
    code: string
    message: string
    details?: unknown
  }
}

export interface SeoMeta {
  title?: string
  description?: string
  ogImage?: string
}

export interface ContentRef {
  id: string
  slug: string
  title: string
  status: ContentStatus
  isPremium: boolean
}
