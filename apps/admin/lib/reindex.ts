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
