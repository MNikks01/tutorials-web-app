# Template: Test

## Unit / logic (Vitest)

```ts
import { describe, it, expect } from 'vitest'
import { canDownloadBundle } from '@docshub/shared/entitlements'

describe('canDownloadBundle', () => {
  it('allows active subscribers', () => {
    expect(canDownloadBundle({ plan: 'PRO', status: 'ACTIVE' })).toBe(true)
  })
  it('denies free users', () => {
    expect(canDownloadBundle({ plan: 'FREE', status: 'ACTIVE' })).toBe(false)
  })
  it('denies past-due subscribers', () => {
    expect(canDownloadBundle({ plan: 'PRO', status: 'PAST_DUE' })).toBe(false)
  })
})
```

## Component (Testing Library)

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Callout } from '@docshub/ui'

it('renders title and is announced as a note', async () => {
  render(
    <Callout title="Heads up" variant="warning">
      Be careful
    </Callout>,
  )
  expect(screen.getByRole('note')).toHaveTextContent('Heads up')
})
```

## E2E (Playwright)

```ts
import { test, expect } from '@playwright/test'

test('reader navigates doc with next/prev', async ({ page }) => {
  await page.goto('/docs/docker')
  await page.getByRole('link', { name: /next/i }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
})
```

## Rules

AAA · deterministic (fixed clock/seed, isolated DB, mocked externals) · query by role/label ·
cover happy + edge + failure + authz-denied · no flakiness.

```

```
