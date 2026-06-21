import { prisma } from '@docshub/database'

export const dynamic = 'force-dynamic'

export default async function Overview() {
  const [docs, posts, tools, users, comments, subscribers] = await Promise.all([
    prisma.doc.count(),
    prisma.post.count(),
    prisma.aiTool.count(),
    prisma.user.count(),
    prisma.comment.count(),
    prisma.newsletterSubscriber.count(),
  ])
  const kpis: [string, number][] = [
    ['Docs', docs],
    ['Posts', posts],
    ['AI Tools', tools],
    ['Users', users],
    ['Comments', comments],
    ['Subscribers', subscribers],
  ]

  return (
    <div>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {kpis.map(([label, value]) => (
          <div key={label} className="border-border rounded-lg border p-5">
            <p className="text-muted text-sm">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
