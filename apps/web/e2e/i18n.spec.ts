import { test, expect } from '@playwright/test'

// Home page renders without a DB, so locale routing is testable without the full stack.

test('default locale serves at / with lang=en', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await expect(page.getByText('All rights reserved.')).toBeVisible()
})

test('spanish locale serves at /es with translated chrome', async ({ page }) => {
  await page.goto('/es')
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
  await expect(page.getByText('Todos los derechos reservados.')).toBeVisible()
})

test('locale switcher moves between locales', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('link', { name: 'ES' }).click()
  await expect(page).toHaveURL(/\/es$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'es')
})
