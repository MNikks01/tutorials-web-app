import { test, expect } from '@playwright/test'

// Requires the dev stack running with seeded content (pnpm db:seed).
// The seed creates the "Docker" doc with an "Installing Docker" page.

test('docs index lists published documentation', async ({ page }) => {
  await page.goto('/docs')
  await expect(page.getByRole('heading', { name: 'Documentation' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Docker' })).toBeVisible()
})

test('reader can open a doc and see the reading layout', async ({ page }) => {
  await page.goto('/docs/docker')
  // Doc landing redirects to the first page.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('navigation', { name: /navigation/i })).toBeVisible()
  await expect(page.getByRole('progressbar', { name: 'Reading progress' })).toBeAttached()
})

test('search returns results for a known term', async ({ page }) => {
  await page.goto('/search?q=Installing')
  await expect(page.getByRole('link', { name: /Installing Docker/i })).toBeVisible()
})
