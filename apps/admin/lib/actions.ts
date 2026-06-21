'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@docshub/database'
import { slugify, ROLES } from '@docshub/shared'
import type { ContentStatus, Role } from '@docshub/shared'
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
