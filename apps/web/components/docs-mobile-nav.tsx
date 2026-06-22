'use client'

import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import type { SidebarGroup } from '@/lib/docs-nav'
import type { TocEntry } from '@docshub/content'
import { DocSidebar } from './doc-sidebar'
import { DocToc } from './doc-toc'

interface Props {
  docTitle: string
  docSlug: string
  groups: SidebarGroup[]
  activeSlug?: string
  toc: TocEntry[]
}

/**
 * Mobile (<md) navigation for the docs reader: a sticky trigger bar opens a slide-in drawer
 * containing the course nav + on-this-page TOC. Closes on overlay click, Escape, or any link
 * (clicks bubble to the wrapper). Hidden at md+ where the rails are visible.
 */
export function DocsMobileNav({ docTitle, docSlug, groups, activeSlug, toc }: Props) {
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  // Close the drawer whenever navigation happens (e.g. a nav link was activated).
  useEffect(() => setOpen(false), [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <div className="md:hidden">
      <div className="border-border bg-bg/85 sticky top-16 z-30 border-b backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-2.5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={open}
            className="border-border bg-surface text-fg hover:border-border-strong inline-flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm font-medium"
          >
            <span aria-hidden>☰</span> Contents
          </button>
          <span className="text-fg-subtle truncate text-sm">{docTitle}</span>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Contents">
          <button
            type="button"
            aria-label="Close menu"
            className="bg-bg/70 absolute inset-0 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="bg-bg border-border absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col border-r shadow-lg">
            <div className="border-border flex items-center justify-between border-b px-5 py-3">
              <span className="text-fg text-sm font-semibold">Contents</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="text-fg-subtle hover:text-fg rounded-md px-2 py-1 text-lg leading-none"
              >
                ✕
              </button>
            </div>
            {/* navigation closes the drawer via the pathname effect above */}
            <div className="flex-1 overflow-y-auto p-5">
              <DocSidebar
                docTitle={docTitle}
                docSlug={docSlug}
                groups={groups}
                activeSlug={activeSlug}
              />
              {toc.length > 0 ? (
                <div className="border-border mt-6 border-t pt-5">
                  <DocToc items={toc} />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
