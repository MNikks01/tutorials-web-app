'use client'

import type { TocEntry } from '@docshub/content'

export function DocToc({ items }: { items: TocEntry[] }) {
  if (items.length === 0) return null
  return (
    <nav aria-label="On this page" className="border-border border-l pl-4 text-sm">
      <p className="text-fg-subtle mb-3 text-[0.7rem] font-semibold uppercase tracking-wider">
        On this page
      </p>
      <ul className="space-y-2.5">
        {items.map((item) => (
          <li key={item.id} style={{ paddingLeft: (item.depth - 2) * 12 }}>
            <a
              href={`#${item.id}`}
              className="text-fg-muted hover:text-accent block leading-snug transition-colors"
            >
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
