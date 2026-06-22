import { prisma } from '@docshub/database'
import type { Difficulty } from '@docshub/database'

/** Published guides, newest first, optionally filtered by difficulty. */
export async function getPublishedGuides(opts: { difficulty?: Difficulty } = {}) {
  return prisma.guide.findMany({
    where: {
      status: 'PUBLISHED',
      deletedAt: null,
      ...(opts.difficulty ? { difficulty: opts.difficulty } : {}),
    },
    include: { category: true },
    orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }],
  })
}

export async function getGuideBySlug(slug: string) {
  return prisma.guide.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: { category: true },
  })
}
