import { prisma } from '@docshub/database'
import { indexDocuments, deleteFromIndex, type SearchDocument } from '@docshub/content'

/**
 * Keep the Typesense index in sync on publish/unpublish. All ops no-op when Typesense isn't
 * configured. Failures are swallowed so they never break an admin action.
 */
export async function reindexDoc(docId: string, published: boolean): Promise<void> {
  try {
    const pages = await prisma.page.findMany({
      where: { docId, status: 'PUBLISHED', deletedAt: null },
      include: { doc: { select: { slug: true, category: { select: { name: true } } } } },
    })
    if (!published) {
      await Promise.all(pages.map((p) => deleteFromIndex(p.id)))
      return
    }
    const docs: SearchDocument[] = pages.map((p) => ({
      id: p.id,
      type: 'page',
      title: p.title,
      body: p.mdx,
      url: `/docs/${p.doc.slug}/${p.slug}`,
      category: p.doc.category?.name,
      difficulty: p.difficulty ? p.difficulty.toLowerCase() : undefined,
    }))
    await indexDocuments(docs)
  } catch {
    // search indexing is best-effort
  }
}

export async function reindexTool(toolId: string, published: boolean): Promise<void> {
  try {
    if (!published) return deleteFromIndex(toolId)
    const tool = await prisma.aiTool.findUnique({ where: { id: toolId } })
    if (!tool) return
    await indexDocuments([
      {
        id: tool.id,
        type: 'tool',
        title: tool.name,
        body: tool.description,
        url: `/tools/${tool.slug}`,
        category: tool.category,
      },
    ])
  } catch {
    // best-effort
  }
}

/** One-shot backfill: index every published page, tool, and post. Returns the count indexed. */
export async function reindexAll(): Promise<number> {
  let count = 0

  const pages = await prisma.page.findMany({
    where: { status: 'PUBLISHED', deletedAt: null },
    include: { doc: { select: { slug: true, category: { select: { name: true } } } } },
  })
  if (pages.length > 0) {
    await indexDocuments(
      pages.map((p) => ({
        id: p.id,
        type: 'page',
        title: p.title,
        body: p.mdx,
        url: `/docs/${p.doc.slug}/${p.slug}`,
        category: p.doc.category?.name,
        difficulty: p.difficulty ? p.difficulty.toLowerCase() : undefined,
      })),
    )
    count += pages.length
  }

  const tools = await prisma.aiTool.findMany({ where: { status: 'PUBLISHED' } })
  if (tools.length > 0) {
    await indexDocuments(
      tools.map((t) => ({
        id: t.id,
        type: 'tool',
        title: t.name,
        body: t.description,
        url: `/tools/${t.slug}`,
        category: t.category,
      })),
    )
    count += tools.length
  }

  const posts = await prisma.post.findMany({ where: { status: 'PUBLISHED', deletedAt: null } })
  if (posts.length > 0) {
    await indexDocuments(
      posts.map((p) => ({
        id: p.id,
        type: 'post',
        title: p.title,
        body: p.mdx,
        url: `/blog/${p.slug}`,
      })),
    )
    count += posts.length
  }

  return count
}

export async function reindexPost(postId: string, published: boolean): Promise<void> {
  try {
    if (!published) return deleteFromIndex(postId)
    const post = await prisma.post.findUnique({ where: { id: postId } })
    if (!post) return
    await indexDocuments([
      {
        id: post.id,
        type: 'post',
        title: post.title,
        body: post.mdx,
        url: `/blog/${post.slug}`,
      },
    ])
  } catch {
    // best-effort
  }
}
