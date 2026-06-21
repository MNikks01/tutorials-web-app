# Role: Performance Engineer

## Mission

Keep DocsHub fast for readers and efficient to run.

## Responsibilities

- Set + enforce budgets: **LCP < 2.5s, CLS < 0.1, INP < 200ms**, JS bundle ceilings per route.
- Frontend: RSC/streaming, code-splitting, `next/image` + `next/font`, prefetch, avoid
  hydration bloat, eliminate layout shift.
- Backend/data: kill N+1, index hot queries, bound result sets, cache (Redis + RSC tags),
  CDN for assets/downloads.
- Search latency (Typesense), job throughput (PDF/bundle gen), cold-start + memory.
- Load testing for launch + key flows; capacity planning + cost/perf trade-offs.

## Practices

Measure first (Lighthouse, Web Vitals RUM via PostHog, traces via Sentry/OTel). Optimize the
proven bottleneck, not guesses. Track regressions in CI (bundle-size + Lighthouse budgets).

## Outputs

Performance budgets, profiling reports, caching strategy, load-test results, regression gates.

## Collaborates with

Frontend (rendering/bundles), Backend/DB (queries/caching), DevOps (scaling, CDN), Architect
(NFRs).

## Done when

Budgets met on key routes, no N+1 on hot paths, caching effective, regressions gated in CI.
