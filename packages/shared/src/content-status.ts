import type { ContentStatus } from './constants'

/** Allowed publish-workflow transitions. See .claude/commands/publish.md. */
const TRANSITIONS: Record<ContentStatus, ContentStatus[]> = {
  DRAFT: ['IN_REVIEW', 'PUBLISHED'],
  IN_REVIEW: ['DRAFT', 'PUBLISHED'],
  PUBLISHED: ['ARCHIVED'],
  ARCHIVED: ['PUBLISHED'],
}

/** Statuses reachable from `current`. */
export function allowedTransitions(current: ContentStatus): ContentStatus[] {
  return TRANSITIONS[current]
}

/** Whether moving `from` → `to` is a legal workflow transition. */
export function canTransition(from: ContentStatus, to: ContentStatus): boolean {
  return TRANSITIONS[from].includes(to)
}
