import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.warn('🌱 Seeding DocsHub...')

  const admin = await prisma.user.upsert({
    where: { email: 'admin@docshub.local' },
    update: {},
    create: { email: 'admin@docshub.local', name: 'DocsHub Admin', role: 'ADMIN' },
  })

  const containers = await prisma.category.upsert({
    where: { slug: 'containers-orchestration' },
    update: {},
    create: {
      name: 'Containers & Orchestration',
      slug: 'containers-orchestration',
      description: 'Docker, Kubernetes, and the cloud-native stack.',
      order: 1,
    },
  })

  const docker = await prisma.doc.upsert({
    where: { slug: 'docker' },
    update: {},
    create: {
      title: 'Docker',
      slug: 'docker',
      summary: 'Build, ship, and run applications in containers.',
      categoryId: containers.id,
      status: 'PUBLISHED',
      authorId: admin.id,
      publishedAt: new Date(),
    },
  })

  const setup = await prisma.chapter.upsert({
    where: { docId_slug: { docId: docker.id, slug: 'setup' } },
    update: {},
    create: { docId: docker.id, title: 'Setup', slug: 'setup', order: 1 },
  })

  await prisma.page.upsert({
    where: { docId_slug: { docId: docker.id, slug: 'installing-docker' } },
    update: {},
    create: {
      docId: docker.id,
      chapterId: setup.id,
      title: 'Installing Docker',
      slug: 'installing-docker',
      order: 1,
      readingTime: 3,
      status: 'PUBLISHED',
      mdx: '# Installing Docker\n\nInstall Docker on your platform.\n\n```bash\napt-get install docker\n```\n',
    },
  })

  await prisma.aiTool.upsert({
    where: { slug: 'claude' },
    update: {},
    create: {
      name: 'Claude',
      slug: 'claude',
      description: 'AI assistant for coding, writing, and reasoning.',
      websiteUrl: 'https://claude.ai',
      category: 'CODING',
      pricingModel: 'FREEMIUM',
      latestModel: 'Opus 4.8',
      features: ['Agentic coding', 'Long context', 'MCP'],
      status: 'PUBLISHED',
    },
  })

  const tools = [
    {
      name: 'Cursor',
      slug: 'cursor',
      description: 'AI-first code editor built for pair-programming with models.',
      websiteUrl: 'https://cursor.com',
      category: 'CODING' as const,
      pricingModel: 'FREEMIUM' as const,
      latestModel: 'Composer',
      features: ['Inline edits', 'Codebase chat', 'Agent mode'],
    },
    {
      name: 'ChatGPT',
      slug: 'chatgpt',
      description: 'Conversational assistant for writing, research, and coding.',
      websiteUrl: 'https://chatgpt.com',
      category: 'CHATBOTS' as const,
      pricingModel: 'FREEMIUM' as const,
      latestModel: 'GPT-5',
      features: ['Web browsing', 'Vision', 'Custom GPTs'],
    },
    {
      name: 'Perplexity',
      slug: 'perplexity',
      description: 'Answer engine that cites its sources.',
      websiteUrl: 'https://perplexity.ai',
      category: 'SEARCH' as const,
      pricingModel: 'FREEMIUM' as const,
      latestModel: 'Sonar',
      features: ['Citations', 'Focus modes', 'Collections'],
    },
    {
      name: 'Midjourney',
      slug: 'midjourney',
      description: 'High-quality AI image generation.',
      websiteUrl: 'https://midjourney.com',
      category: 'DESIGN' as const,
      pricingModel: 'PAID' as const,
      priceFrom: 1000,
      latestModel: 'v7',
      features: ['Stylize', 'Variations', 'Upscaling'],
    },
  ]

  for (const t of tools) {
    await prisma.aiTool.upsert({
      where: { slug: t.slug },
      update: {},
      create: { ...t, status: 'PUBLISHED' },
    })
  }

  console.warn('✅ Seed complete.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
