# Template: API Route Handler

Validate input, enforce authz, return typed envelope.

```ts
// apps/web/app/api/v1/tools/route.ts
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { prisma } from '@docshub/database'
import { rateLimit } from '@/lib/rate-limit'

const querySchema = z.object({
  category: z.string().optional(),
  pricing: z.enum(['FREE', 'FREEMIUM', 'PAID']).optional(),
  cursor: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
})

export async function GET(req: Request) {
  const limited = await rateLimit(req, 'tools:list')
  if (!limited.ok) {
    return NextResponse.json(
      { error: { code: 'RATE_LIMITED', message: 'Too many requests' } },
      { status: 429, headers: { 'Retry-After': String(limited.retryAfter) } },
    )
  }

  const parsed = querySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams))
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: 'INVALID_INPUT', message: 'Bad query', details: parsed.error.flatten() } },
      { status: 422 },
    )
  }

  const { category, pricing, cursor, limit } = parsed.data
  const items = await prisma.aiTool.findMany({
    where: { status: 'PUBLISHED', category: category as never, pricingModel: pricing },
    take: limit + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    orderBy: { releaseDate: 'desc' },
  })

  const nextCursor = items.length > limit ? items.pop()!.id : null
  return NextResponse.json({ items, nextCursor })
}
```

## Checklist

- [ ] Zod-validated input → 422 on failure. [ ] Rate-limited if public.
- [ ] AuthZ/RBAC for mutations; audit-log sensitive actions.
- [ ] No raw DB errors leaked; error envelope shape. [ ] Cursor pagination + bounded `limit`.
- [ ] Contract test added. Webhooks: verify signature, read raw body.

```

```
