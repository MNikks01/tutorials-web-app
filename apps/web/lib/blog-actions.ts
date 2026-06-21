'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { prisma } from '@docshub/database'
import { commentSchema } from '@docshub/shared'
import { auth } from '@/auth'
import { captureEvent } from './analytics'

/** Add a comment to a post (authed). Re-renders the post page on success. */
export async function addComment(formData: FormData) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const parsed = commentSchema.safeParse({
    postId: formData.get('postId'),
    body: formData.get('body'),
    parentId: formData.get('parentId') || undefined,
  })
  if (!parsed.success) return

  await prisma.comment.create({
    data: {
      postId: parsed.data.postId,
      userId: session.user.id,
      body: parsed.data.body,
      parentId: parsed.data.parentId ?? null,
    },
  })

  await captureEvent('comment_created', session.user.id, { postId: parsed.data.postId })
  revalidatePath(`/blog/${String(formData.get('slug'))}`)
}

/** Toggle a reaction of `type` on a post for the current user (authed). */
export async function toggleReaction(postId: string, type: string, slug: string) {
  const session = await auth()
  if (!session?.user) redirect('/sign-in')

  const existing = await prisma.reaction.findUnique({
    where: { postId_userId_type: { postId, userId: session.user.id, type } },
  })
  if (existing) {
    await prisma.reaction.delete({ where: { id: existing.id } })
  } else {
    await prisma.reaction.create({ data: { postId, userId: session.user.id, type } })
  }

  revalidatePath(`/blog/${slug}`)
}
