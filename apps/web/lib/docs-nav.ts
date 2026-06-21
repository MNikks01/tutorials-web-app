/** Pure helpers for documentation navigation. No DB access — unit-testable. */

export interface NavPage {
  id: string
  title: string
  slug: string
  order: number
  chapterId: string | null
  isPremium: boolean
}

export interface NavChapter {
  id: string
  title: string
  slug: string
  order: number
}

export interface SidebarGroup {
  chapter: NavChapter | null
  pages: NavPage[]
}

/**
 * Group pages under their chapters in display order. Pages with no chapter are collected
 * into a leading "null" group. Chapters are ordered by `order`, pages within by `order`.
 */
export function buildSidebar(chapters: NavChapter[], pages: NavPage[]): SidebarGroup[] {
  const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order
  const sortedChapters = [...chapters].sort(byOrder)

  const groups: SidebarGroup[] = []
  const loosePages = pages.filter((p) => !p.chapterId).sort(byOrder)
  if (loosePages.length > 0) groups.push({ chapter: null, pages: loosePages })

  for (const chapter of sortedChapters) {
    const chapterPages = pages.filter((p) => p.chapterId === chapter.id).sort(byOrder)
    if (chapterPages.length > 0) groups.push({ chapter, pages: chapterPages })
  }
  return groups
}

/** Flatten pages into a single reading order (chapter order, then page order). */
export function flattenPages(chapters: NavChapter[], pages: NavPage[]): NavPage[] {
  return buildSidebar(chapters, pages).flatMap((g) => g.pages)
}

export interface Adjacent {
  prev: NavPage | null
  next: NavPage | null
}

/** Previous/next page relative to `currentSlug` within the flat reading order. */
export function adjacentPages(ordered: NavPage[], currentSlug: string): Adjacent {
  const idx = ordered.findIndex((p) => p.slug === currentSlug)
  if (idx === -1) return { prev: null, next: null }
  return {
    prev: idx > 0 ? ordered[idx - 1]! : null,
    next: idx < ordered.length - 1 ? ordered[idx + 1]! : null,
  }
}
