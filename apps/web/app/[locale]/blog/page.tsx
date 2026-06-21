import type { Metadata } from 'next'
import { Link } from '@/i18n/navigation'
import { getPublishedPosts } from '@/lib/queries/posts'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { NewsletterForm } from '@/components/newsletter-form'

export const dynamic = 'force-dynamic'

export const metadata: Metadata = {
  title: 'Blog',
  description: 'Technical articles, opinions, and reviews from the DocsHub team.',
  alternates: { canonical: '/blog' },
}

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string }>
}) {
  const { tag } = await searchParams
  const posts = await getPublishedPosts({ tag })

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Blog' }]} />
      <h1 className="mt-4 text-3xl font-bold">Blog</h1>
      <p className="text-muted mt-2">
        Technical articles, opinions, and reviews{tag ? ` tagged “${tag}”` : ''}.
      </p>

      {posts.length === 0 ? (
        <p className="text-muted mt-10">No posts yet.</p>
      ) : (
        <ul className="mt-8 space-y-6">
          {posts.map((post) => (
            <li key={post.id}>
              <Link href={`/blog/${post.slug}`} className="group block">
                <p className="text-muted text-xs">
                  {post.category?.name ?? 'Uncategorized'} ·{' '}
                  {(post.publishedAt ?? post.createdAt).toLocaleDateString('en-US')}
                </p>
                <h2 className="group-hover:text-accent mt-1 text-xl font-semibold">{post.title}</h2>
                {post.excerpt ? <p className="text-muted mt-1">{post.excerpt}</p> : null}
                {post.tags.length > 0 ? (
                  <p className="text-muted mt-2 text-xs">
                    {post.tags.map((t) => `#${t.tag.slug}`).join(' ')}
                  </p>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="border-border mt-16 border-t pt-10">
        <h2 className="text-lg font-semibold">Subscribe to the newsletter</h2>
        <p className="text-muted mb-4 mt-1 text-sm">New posts and docs, straight to your inbox.</p>
        <NewsletterForm source="blog" />
      </section>
    </div>
  )
}
