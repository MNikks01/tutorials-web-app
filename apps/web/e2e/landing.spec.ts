import { test, expect } from '@playwright/test'

test('landing page renders hero and key sections', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Featured Docs' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Pricing' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Browse Docs' })).toBeVisible()
})

test('skip-to-content link is present for accessibility', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeAttached()
})
