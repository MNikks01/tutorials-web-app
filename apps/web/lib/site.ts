export const site = {
  name: 'DocsHub',
  tagline: 'Learn anything. Read like a book.',
  description:
    'A documentation & knowledge platform — technical docs, setup guides, an AI-tools directory, and a blog. Reading-first, free and premium.',
  url: process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  nav: [
    { label: 'Docs', href: '/docs' },
    { label: 'Guides', href: '/guides' },
    { label: 'AI Tools', href: '/tools' },
    { label: 'Blog', href: '/blog' },
    { label: 'Pricing', href: '/pricing' },
  ],
} as const
