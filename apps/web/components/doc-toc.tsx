import type { TocEntry } from '@docshub/content'

export function DocToc({ items }: { items: TocEntry[] }) {
  if (items.length === 0) return null
  return (
    <nav aria-label="On this page" className="text-sm">
      <p className="text-muted mb-2 text-xs font-medium uppercase tracking-wide">On this page</p>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.id} style={{ paddingLeft: (item.depth - 2) * 12 }}>
            <a href={`#${item.id}`} className="text-muted hover:text-fg">
              {item.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  )
}
