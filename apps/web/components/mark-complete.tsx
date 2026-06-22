'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@docshub/ui'
import { togglePageComplete } from '@/lib/progress-actions'

/** Toggle a lesson's completion. Optimistic; refreshes server data so progress bars update. */
export function MarkComplete({
  pageId,
  initialComplete,
}: {
  pageId: string
  initialComplete: boolean
}) {
  const [complete, setComplete] = useState(initialComplete)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  function onClick() {
    const optimistic = !complete
    setComplete(optimistic)
    startTransition(async () => {
      const res = await togglePageComplete(pageId)
      if (!res.ok) {
        setComplete(!optimistic) // revert
        if (res.reason === 'unauthenticated') router.push('/sign-in')
        return
      }
      setComplete(res.completed)
      router.refresh()
    })
  }

  return (
    <Button
      variant={complete ? 'primary' : 'secondary'}
      size="sm"
      onClick={onClick}
      disabled={pending}
      aria-pressed={complete}
    >
      {complete ? '✓ Completed' : 'Mark as complete'}
    </Button>
  )
}
