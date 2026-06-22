'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@docshub/database'
import { slugify, ROLES } from '@docshub/shared'
import type { ContentStatus, Role } from '@docshub/shared'
import { deleteFromIndex } from '@docshub/content'
import { requireEditor, requireAdmin } from './auth-guard'
import { reindexDoc, reindexPost, reindexTool, reindexAll } from './reindex'

async function audit(actorId: string, action: string, entity: string, entityId: string) {
  await prisma.auditLog.create({ data: { actorId, action, entity, entityId } })
}

// ── Docs ────────────────────────────────────────────────
export async function createDoc(formData: FormData) {
  const user = await requireEditor()
  const title = String(formData.get('title') ?? '').trim()
  const categoryId = String(formData.get('categoryId') ?? '')
  if (!title || !categoryId) return
  const doc = await prisma.doc.create({
    data: {
      title,
      slug: slugify(title),
      categoryId,
      summary: String(formData.get('summary') ?? '') || null,
      authorId: user.id,
    },
  })
  await audit(user.id, 'doc.create', 'Doc', doc.id)
  revalidatePath('/docs')
}

export async function setDocStatus(id: string, status: ContentStatus) {
  const user = await requireEditor()
  await prisma.doc.update({
    where: { id },
    data: { status, ...(status === 'PUBLISHED' ? { publishedAt: new Date() } : {}) },
  })
  await audit(user.id, `doc.${status.toLowerCase()}`, 'Doc', id)
  await reindexDoc(id, status === 'PUBLISHED')
  revalidatePath('/docs')
}

export async function updateDoc(id: string, formData: FormData) {
  const user = await requireEditor()
  const title = String(formData.get('title') ?? '').trim()
  const categoryId = String(formData.get('categoryId') ?? '')
  if (!title || !categoryId) return
  await prisma.doc.update({
    where: { id },
    data: { title, categoryId, summary: String(formData.get('summary') ?? '') || null },
  })
  await audit(user.id, 'doc.update', 'Doc', id)
  revalidatePath(`/docs/${id}`)
  revalidatePath('/docs')
}

/** Soft-delete: archive + hide from the site, and drop the doc's pages from search. */
export async function deleteDoc(id: string) {
  const user = await requireEditor()
  await prisma.doc.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await reindexDoc(id, false)
  await audit(user.id, 'doc.delete', 'Doc', id)
  revalidatePath('/docs')
}

// ── Categories ──────────────────────────────────────────
export async function createCategory(formData: FormData) {
  const user = await requireEditor()
  const name = String(formData.get('name') ?? '').trim()
  if (!name) return
  const category = await prisma.category.upsert({
    where: { slug: slugify(name) },
    update: { name },
    create: {
      name,
      slug: slugify(name),
      description: String(formData.get('description') ?? '') || null,
    },
  })
  await audit(user.id, 'category.create', 'Category', category.id)
  revalidatePath('/docs')
}

// ── Pages ───────────────────────────────────────────────
export async function createPage(docId: string, formData: FormData) {
  const user = await requireEditor()
  const title = String(formData.get('title') ?? '').trim()
  if (!title) return
  const max = await prisma.page.aggregate({ where: { docId }, _max: { order: true } })
  const page = await prisma.page.create({
    data: {
      docId,
      title,
      slug: slugify(title),
      order: (max._max.order ?? 0) + 1,
      mdx: String(formData.get('mdx') ?? '') || `# ${title}\n`,
    },
  })
  await audit(user.id, 'page.create', 'Page', page.id)
  revalidatePath(`/docs/${docId}`)
}

export async function updatePage(id: string, docId: string, formData: FormData) {
  const user = await requireEditor()
  const title = String(formData.get('title') ?? '').trim()
  if (!title) return
  await prisma.page.update({
    where: { id },
    data: { title, mdx: String(formData.get('mdx') ?? '') },
  })
  await audit(user.id, 'page.update', 'Page', id)
  await reindexDoc(docId, true)
  revalidatePath(`/docs/${docId}`)
}

export async function setPageStatus(id: string, docId: string, status: ContentStatus) {
  const user = await requireEditor()
  await prisma.page.update({ where: { id }, data: { status } })
  await audit(user.id, `page.${status.toLowerCase()}`, 'Page', id)
  if (status === 'PUBLISHED') await reindexDoc(docId, true)
  else await deleteFromIndex(id)
  revalidatePath(`/docs/${docId}`)
}

export async function deletePage(id: string, docId: string) {
  const user = await requireEditor()
  await prisma.page.update({ where: { id }, data: { deletedAt: new Date(), status: 'ARCHIVED' } })
  await deleteFromIndex(id)
  await audit(user.id, 'page.delete', 'Page', id)
  revalidatePath(`/docs/${docId}`)
}

/** Create a draft page from an uploaded Markdown file (title = first H1, else filename). */
export async function uploadPageMarkdown(docId: string, formData: FormData) {
  const user = await requireEditor()
  const file = formData.get('file')
  if (!(file instanceof File) || file.size === 0) return
  const text = await file.text()
  const title = (text.match(/^#\s+(.+)$/m)?.[1] ?? file.name.replace(/\.mdx?$/i, '')).trim()
  const max = await prisma.page.aggregate({ where: { docId }, _max: { order: true } })
  const page = await prisma.page.create({
    data: {
      docId,
      title,
      slug: slugify(title) || `page-${Date.now()}`,
      order: (max._max.order ?? 0) + 1,
      mdx: text,
    },
  })
  await audit(user.id, 'page.upload', 'Page', page.id)
  revalidatePath(`/docs/${docId}`)
}

// ── Posts ───────────────────────────────────────────────
export async function createPost(formData: FormData) {
  const user = await requireEditor()
  const title = String(formData.get('title') ?? '').trim()
  if (!title) return
  const post = await prisma.post.create({
    data: {
      title,
      slug: slugify(title),
      excerpt: String(formData.get('excerpt') ?? '') || null,
      mdx: String(formData.get('mdx') ?? '') || `# ${title}\n`,
      categoryId: String(formData.get('categoryId') ?? '') || null,
      authorId: user.id,
    },
  })
  await audit(user.id, 'post.create', 'Post', post.id)
  revalidatePath('/posts')
}

export async function setPostStatus(id: string, status: ContentStatus) {
  const user = await requireEditor()
  await prisma.post.update({
    where: { id },
    data: { status, ...(status === 'PUBLISHED' ? { publishedAt: new Date() } : {}) },
  })
  await audit(user.id, `post.${status.toLowerCase()}`, 'Post', id)
  await reindexPost(id, status === 'PUBLISHED')
  revalidatePath('/posts')
}

// ── AI tools ────────────────────────────────────────────
export async function createTool(formData: FormData) {
  const user = await requireEditor()
  const name = String(formData.get('name') ?? '').trim()
  const websiteUrl = String(formData.get('websiteUrl') ?? '').trim()
  const category = String(formData.get('category') ?? '')
  if (!name || !websiteUrl || !category) return
  const tool = await prisma.aiTool.create({
    data: {
      name,
      slug: slugify(name),
      description: String(formData.get('description') ?? ''),
      websiteUrl,
      category: category as never,
      pricingModel: (String(formData.get('pricingModel') ?? 'FREEMIUM') || 'FREEMIUM') as never,
      latestModel: String(formData.get('latestModel') ?? '') || null,
      features: [],
    },
  })
  await audit(user.id, 'tool.create', 'AiTool', tool.id)
  revalidatePath('/tools')
}

export async function setToolStatus(id: string, status: ContentStatus) {
  const user = await requireEditor()
  await prisma.aiTool.update({ where: { id }, data: { status } })
  await audit(user.id, `tool.${status.toLowerCase()}`, 'AiTool', id)
  await reindexTool(id, status === 'PUBLISHED')
  revalidatePath('/tools')
}

// ── Search backfill (ADMIN) ─────────────────────────────
export async function reindexSearch() {
  const admin = await requireAdmin()
  const count = await reindexAll()
  await audit(admin.id, 'search.reindex', 'Search', String(count))
  revalidatePath('/analytics')
}

// ── Users (ADMIN) ───────────────────────────────────────
export async function setUserRole(formData: FormData) {
  const admin = await requireAdmin()
  const userId = String(formData.get('userId') ?? '')
  const role = String(formData.get('role') ?? '') as Role
  if (!userId || !ROLES.includes(role)) return
  await prisma.user.update({ where: { id: userId }, data: { role } })
  await audit(admin.id, 'user.role', 'User', userId)
  revalidatePath('/users')
}
