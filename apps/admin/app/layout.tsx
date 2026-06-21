import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'DocsHub Admin',
  description: 'Authoring and content management for DocsHub.',
  robots: { index: false, follow: false },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-dvh">{children}</body>
    </html>
  )
}
