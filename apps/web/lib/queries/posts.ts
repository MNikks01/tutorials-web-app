import { prisma } from '@docshub/database'

/** Published posts, newest first, optionally filtered by tag slug. */
export async function getPublishedPosts(opts: { tag?: string } = {}) {
  return prisma.post.findMany({
    where: {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(opts.tag ? { tags: { some: { tag: { slug: opts.tag } } } } : {}),
    },
    include: {
      author: { select: { name: true, image: true } },
      category: true,
      tags: { include: { tag: true } },
    },
    orderBy: { publishedAt: 'desc' },
  })
}

export async function getPostBySlug(slug: string) {
  return prisma.post.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      author: { select: { id: true, name: true, image: true } },
      category: true,
      tags: { include: { tag: true } },
      comments: {
        include: { user: { select: { name: true, image: true } } },
        orderBy: { createdAt: 'asc' },
      },
      reactions: { select: { type: true, userId: true } },
    },
  })
}

/** Posts in the same category, excluding the current one. */
export async function getRelatedPosts(postId: string, categoryId: string | null, limit = 3) {
  if (!categoryId) return []
  return prisma.post.findMany({
    where: { status: 'PUBLISHED', deletedAt: null, categoryId, id: { not: postId } },
    take: limit,
    orderBy: { publishedAt: 'desc' },
  })
}
