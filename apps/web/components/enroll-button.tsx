'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@docshub/ui'
import { enroll } from '@/lib/enrollment-actions'

/** Enroll in a course. Once enrolled, renders a static "Enrolled" state. */
export function EnrollButton({
  docId,
  initialEnrolled,
}: {
  docId: string
  initialEnrolled: boolean
}) {
  const [enrolled, setEnrolled] = useState(initialEnrolled)
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  if (enrolled) {
    return <span className="text-muted text-sm">✓ Enrolled</span>
  }

  function onClick() {
    startTransition(async () => {
      const res = await enroll(docId)
      if (!res.ok) {
        if (res.reason === 'unauthenticated') router.push('/sign-in')
        return
      }
      setEnrolled(true)
      router.refresh()
    })
  }

  return (
    <Button variant="secondary" size="sm" onClick={onClick} disabled={pending}>
      Enroll
    </Button>
  )
}
