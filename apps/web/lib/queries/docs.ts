import { prisma } from '@docshub/database'
import type { NavChapter, NavPage } from '../docs-nav'

/** All published docs with their category, for the docs index. */
export async function getPublishedDocs() {
  return prisma.doc.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    include: { category: true },
    orderBy: [{ category: { order: 'asc' } }, { title: 'asc' }],
  })
}

/** Categories that contain at least one published doc, with those docs. */
export async function getDocCategories() {
  return prisma.category.findMany({
    where: { docs: { some: { status: 'PUBLISHED', deletedAt: null } } },
    include: {
      docs: {
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: { title: 'asc' },
      },
    },
    orderBy: { order: 'asc' },
  })
}

/** A published doc by slug, with chapters + published pages for the sidebar. */
export async function getDocBySlug(slug: string) {
  const doc = await prisma.doc.findFirst({
    where: { slug, status: 'PUBLISHED', deletedAt: null },
    include: {
      category: true,
      chapters: { orderBy: { order: 'asc' } },
      pages: {
        where: { status: 'PUBLISHED', deletedAt: null },
        orderBy: { order: 'asc' },
        select: {
          id: true,
          title: true,
          slug: true,
          order: true,
          chapterId: true,
          isPremium: true,
        },
      },
    },
  })
  if (!doc) return null

  const chapters: NavChapter[] = doc.chapters.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    order: c.order,
  }))
  const pages: NavPage[] = doc.pages.map((p) => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    order: p.order,
    chapterId: p.chapterId,
    isPremium: p.isPremium,
  }))
  return { doc, chapters, pages }
}

/** A single published page within a doc. */
export async function getPage(docSlug: string, pageSlug: string) {
  return prisma.page.findFirst({
    where: {
      slug: pageSlug,
      status: 'PUBLISHED',
      deletedAt: null,
      doc: { slug: docSlug, status: 'PUBLISHED' },
    },
    include: { doc: { include: { category: true } }, chapter: true },
  })
}
