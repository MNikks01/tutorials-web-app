import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { notFound } from 'next/navigation'
import { readingTime } from '@docshub/shared'
import { getPostBySlug, getRelatedPosts } from '@/lib/queries/posts'
import { getCurrentUser } from '@/lib/current-user'
import { aggregateReactions } from '@/lib/reactions'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { MarkdownContent } from '@/components/markdown'
import { Reactions } from '@/components/reactions'
import { CommentSection } from '@/components/comment-section'
import { site } from '@/lib/site'

export const dynamic = 'force-dynamic'

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params
  const post = await getPostBySlug(slug)
  if (!post) return { title: 'Not found' }
  return {
    title: post.title,
    description: post.excerpt ?? undefined,
    alternates: { canonical: `/blog/${slug}` },
    openGraph: {
      title: post.title,
      description: post.excerpt ?? undefined,
      type: 'article',
      publishedTime: (post.publishedAt ?? post.createdAt).toISOString(),
    },
  }
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params
  const [post, user] = await Promise.all([getPostBySlug(slug), getCurrentUser()])
  if (!post) notFound()
  const related = await getRelatedPosts(post.id, post.categoryId)

  const published = post.publishedAt ?? post.createdAt
  const reactions = aggregateReactions(post.reactions, user?.id ?? null)
  const comments = post.comments.map((c) => ({
    id: c.id,
    parentId: c.parentId,
    body: c.body,
    createdAt: c.createdAt,
    user: { name: c.user.name, image: c.user.image },
  }))

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: post.title,
    description: post.excerpt ?? undefined,
    datePublished: published.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { '@type': 'Person', name: post.author?.name ?? 'DocsHub' },
    mainEntityOfPage: `${site.url}/blog/${post.slug}`,
  }

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <Breadcrumbs items={[{ label: 'Blog', href: '/blog' }, { label: post.title }]} />

      <p className="text-muted mt-4 text-sm">
        {post.category?.name ?? 'Uncategorized'} · {published.toLocaleDateString('en-US')} ·{' '}
        {readingTime(post.mdx)} min read
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">{post.title}</h1>
      {post.author?.name ? <p className="text-muted mt-1 text-sm">By {post.author.name}</p> : null}

      <div className="mt-8 max-w-prose">
        <MarkdownContent source={post.mdx} />
      </div>

      {post.tags.length > 0 ? (
        <p className="text-muted mt-8 text-sm">
          {post.tags.map((t) => (
            <Link key={t.tag.id} href={`/blog?tag=${t.tag.slug}`} className="hover:text-fg mr-2">
              #{t.tag.slug}
            </Link>
          ))}
        </p>
      ) : null}

      <div className="border-border mt-8 border-t pt-6">
        <Reactions postId={post.id} slug={post.slug} items={reactions} />
      </div>

      <CommentSection postId={post.id} slug={post.slug} comments={comments} isAuthed={!!user} />

      {related.length > 0 ? (
        <section className="border-border mt-12 border-t pt-8">
          <h2 className="text-lg font-semibold">Related posts</h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/blog/${r.slug}`}
                  className="border-border hover:border-accent block h-full rounded-md border p-4 text-sm font-medium"
                >
                  {r.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </article>
  )
}
