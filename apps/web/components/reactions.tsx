'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { toggleReaction } from '@/lib/blog-actions'
import type { ReactionAgg } from '@/lib/reactions'

export function Reactions({
  postId,
  slug,
  items,
}: {
  postId: string
  slug: string
  items: ReactionAgg[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  return (
    <div className="flex gap-2">
      {items.map((r) => (
        <button
          key={r.type}
          type="button"
          disabled={pending}
          aria-pressed={r.reacted}
          onClick={() =>
            startTransition(async () => {
              await toggleReaction(postId, r.type, slug)
              router.refresh()
            })
          }
          className={`rounded-full border px-3 py-1 text-sm disabled:opacity-50 ${
            r.reacted ? 'border-accent text-fg' : 'border-border text-muted hover:text-fg'
          }`}
        >
          {r.type} {r.count}
        </button>
      ))}
    </div>
  )
}
