import type { Plan } from '@docshub/shared'
import { canDownloadBundle } from '@docshub/shared'

export type DownloadKind = 'PAGE' | 'DOC' | 'CATEGORY' | 'BUNDLE'

/**
 * Whether a plan may download a given kind. Single pages are a free feature (premium-page
 * gating is handled per-page at the route); doc/category/bundle downloads require Pro.
 */
export function canDownloadKind(kind: DownloadKind, plan: Plan): boolean {
  if (kind === 'PAGE') return true
  return canDownloadBundle(plan)
}

/** Build a safe, unique S3 object key for a user's download artifact. */
export function downloadKey(userId: string, kind: DownloadKind, slug: string): string {
  const safe = slug.replace(/[^a-z0-9-]/gi, '-')
  return `downloads/${userId}/${kind.toLowerCase()}/${safe}-${Date.now()}.zip`
}
