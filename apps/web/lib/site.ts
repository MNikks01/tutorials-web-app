export const site = {
  name: 'DocsHub',
  tagline: 'Learn anything. Read like a book.',
  description:
    'A documentation & knowledge platform — technical docs, setup guides, an AI-tools directory, and a blog. Reading-first, free and premium.',
  url: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  nav: [
    { key: 'docs', label: 'Docs', href: '/docs' },
    { key: 'courses', label: 'Courses', href: '/courses' },
    { key: 'guides', label: 'Guides', href: '/guides' },
    { key: 'tools', label: 'AI Tools', href: '/tools' },
    { key: 'blog', label: 'Blog', href: '/blog' },
    { key: 'pricing', label: 'Pricing', href: '/pricing' },
  ],
} as const
