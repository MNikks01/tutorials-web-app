# 14 — Monitoring & Observability Strategy

## 1. Pillars

- **Errors/Performance:** Sentry (frontend + backend), source maps, release tracking, perf
  transactions, alerting on error-rate spikes + regressions.
- **Product analytics:** PostHog — funnels (read→signup→subscribe), retention, feature flags,
  session insights, Web Vitals RUM.
- **Logs:** structured JSON with request IDs + correlation IDs; **no PII/secrets**; shipped to
  a central store (CloudWatch / Loki).
- **Traces/Metrics:** OpenTelemetry exporters (request latency, DB query time, job throughput,
  cache hit rate).
- **Uptime:** external synthetic checks on `/healthz` + key pages.

## 2. SLOs (targets)

| SLO               | Target             |
| ----------------- | ------------------ |
| Availability      | ≥ 99.9% monthly    |
| LCP (p75)         | < 2.5s             |
| INP (p75)         | < 200ms            |
| CLS (p75)         | < 0.1              |
| API latency (p95) | < 300ms reads      |
| Error rate        | < 0.5% of requests |

Error budgets gate risky releases.

## 3. Health & probes

`/healthz` (liveness), `/readyz` (DB+Redis reachable). Deploy smoke tests; auto-rollback on
failed readiness.

## 4. Dashboards

- **Reliability:** error rate, latency, saturation, uptime.
- **Performance:** Core Web Vitals trend, bundle sizes, cache hit ratio.
- **Product:** DAU/WAU, search success, conversion, MRR/churn, content velocity.
- **Jobs:** queue depth, success/failure, PDF/bundle generation time.

## 5. Alerting

Severity-tiered → on-call (PagerDuty/Opsgenie). P0 (outage/data loss/security) pages
immediately; P1 next-business; P2/P3 ticket. Alert on: error spike, latency breach, queue
backlog, failed migrations, CWV regression, payment webhook failures.

## 6. Incident response

Runbook: detect → triage severity → mitigate (rollback/feature-flag) → communicate → resolve →
**blameless postmortem** → action items in `.claude/memory/lessons-learned.md`. Track recurring
issues in `.claude/memory/known-issues.md`.

## 7. Privacy

Scrub PII in Sentry + logs; respect consent for analytics; data retention limits; EU-friendly
config where applicable.
