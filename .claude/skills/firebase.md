# Skill: Firebase (reference only)

> **Not in the DocsHub runtime.** Auth = Auth.js, DB = Postgres, storage = S3, email =
> Resend (`project/tech-stack.md`). Reference for prototypes or comparison.

## What Firebase offers (and our equivalent)

| Firebase                   | DocsHub equivalent                 |
| -------------------------- | ---------------------------------- |
| Auth (Google/GitHub/email) | Auth.js                            |
| Firestore/RTDB             | PostgreSQL + Prisma                |
| Cloud Storage              | AWS S3 + CloudFront                |
| Cloud Functions            | Next.js route handlers / jobs      |
| FCM                        | Resend (email); web push if needed |
| Hosting                    | Kubernetes/Helm on AWS             |

## If integrating Firebase (e.g. inherited client SDK)

- Never trust client writes — enforce **Security Rules** server-side; treat rules as code,
  test them.
- Keep service-account keys server-side only (secret manager), never in the client bundle.
- Firestore costs scale with reads — denormalize + cache; avoid unbounded listeners.

## Decision rule

Default to our stack. Introducing Firebase for product features requires an ADR in
`memory/decisions.md` with a clear justification.
