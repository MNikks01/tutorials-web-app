# Module 18 — Observability

> The lens you apply to every other module. You cannot operate a system serving millions of users that you cannot see. This module covers the three pillars (logs, metrics, traces), OpenTelemetry as the 2026 vendor-neutral standard, the golden signals, correlation/trace IDs, and SLO/SLI/error-budget practice — with code.

---

## 1. Theory

### 1.1 Definition

**Observability** is the ability to understand a system's internal state from its external outputs, well enough to answer *questions you didn't anticipate* when you built it. It's distinct from **monitoring**: monitoring answers known questions ("is CPU > 80%?"); observability lets you investigate *novel* failures ("why are p99 checkout latencies spiking only for EU users on mobile?") without shipping new code.

### 1.2 The Three Pillars (and what each is for)

- **Logs** — discrete, timestamped events. Best for *what exactly happened* in one request. Must be **structured** (JSON) to be queryable at scale.
- **Metrics** — numeric time series, cheap to store and aggregate. Best for *trends and alerting* (rates, latencies, saturation). Low cardinality.
- **Traces** — the causal path of one request across services, broken into **spans**. Best for *where time went* and *which hop failed* in a distributed call chain.

The three are stitched together by a **correlation/trace ID** that appears in every log line, every span, and (optionally) exemplar-linked metrics. That linkage is what turns three data sources into one investigation.

### 1.3 OpenTelemetry — the 2026 Standard

**OpenTelemetry (OTel)** is the vendor-neutral standard for generating and exporting telemetry. You instrument once with OTel SDKs/auto-instrumentation, send to the **OTel Collector**, and fan out to any backend (Prometheus/Grafana for metrics, Tempo/Jaeger for traces, Loki/ELK for logs, or a vendor like Datadog/Honeycomb). This decouples your code from your observability vendor — a deliberate avoid-lock-in choice that is now table stakes.

### 1.4 SLI / SLO / SLA / Error Budgets

- **SLI (Indicator):** the actual measured number — e.g., "proportion of requests served < 300ms" or "successful-request ratio."
- **SLO (Objective):** the internal target for an SLI — e.g., "99.9% of requests succeed over 28 days."
- **SLA (Agreement):** the external, contractual promise (usually looser than the SLO, with penalties).
- **Error budget:** `100% − SLO`. A 99.9% SLO permits 0.1% failures ≈ ~43 min/month. The budget is *spendable*: ship fast while budget remains; freeze risky changes when it's exhausted. This is how SRE turns reliability into an engineering decision instead of an argument.

---

## 2. Visual Explanations

### 2.1 Three Pillars Stitched by Trace ID

```
                 Request enters with/gets trace_id = abc123
   ┌─────────────────────────────────────────────────────────────┐
   │ LOGS    {"ts":..,"level":"info","trace_id":"abc123","msg":..} │
   │ METRICS http_requests_total{route="/pay",status="200"} +1     │
   │ TRACES  span(api 40ms) ─▶ span(authz 5ms) ─▶ span(db 28ms)    │
   │                              all tagged trace_id=abc123        │
   └─────────────────────────────────────────────────────────────┘
   One ID → jump from "error rate spiked" (metric) to "which requests"
   (logs) to "which hop was slow/failed" (trace).
```

### 2.2 Golden Signals (Google SRE) vs RED vs USE

```
GOLDEN SIGNALS:  Latency · Traffic · Errors · Saturation
RED (services):  Rate · Errors · Duration          (request-driven)
USE (resources): Utilization · Saturation · Errors (CPU/mem/disk/queue)

Use RED for your services, USE for the machines/queues under them.
p50 hides pain; alert on p95/p99 — averages mask the tail that real users feel.
```

### 2.3 Error-Budget Burn

```
SLO 99.9% over 28d  →  budget = 0.1% ≈ 40m19s of allowed failure
  Burn rate 1x  → you'll exactly exhaust budget at period end (fine)
  Burn rate 14x → budget gone in ~2 days  → PAGE + freeze risky deploys
Alert on BURN RATE (fast + slow windows), not on raw error count.
```

---

## 3. Code Examples

### 3.1 Beginner — Structured Logging With a Correlation ID

```typescript
import pino from "pino";
import { randomUUID } from "crypto";
import { AsyncLocalStorage } from "async_hooks";

export const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });
const als = new AsyncLocalStorage<{ traceId: string }>();

// Middleware: assign/propagate a correlation ID and bind it to all logs in this request.
export function correlation(req, res, next) {
  const traceId = req.header("x-request-id") || randomUUID();
  res.setHeader("x-request-id", traceId);
  als.run({ traceId }, () => next());
}

// A child logger that automatically includes the current request's traceId.
export function log() {
  return logger.child({ trace_id: als.getStore()?.traceId });
}
// Usage inside a handler:  log().info({ userId }, "order created");
// → {"level":"info","trace_id":"abc123","userId":42,"msg":"order created"}
// NEVER log secrets, tokens, full PII, or card numbers — redact at the logger level.
```

### 3.2 Intermediate — Prometheus Metrics (RED)

```typescript
import client from "prom-client";
client.collectDefaultMetrics(); // process CPU/mem/event-loop lag (USE signals)

const httpDuration = new client.Histogram({
  name: "http_request_duration_seconds",
  help: "Request latency",
  labelNames: ["method", "route", "status"], // keep cardinality LOW — never label by userId
  buckets: [0.01, 0.05, 0.1, 0.3, 0.5, 1, 2, 5], // tuned to your SLO thresholds
});

export function metrics(req, res, next) {
  const end = httpDuration.startTimer();
  res.on("finish", () =>
    end({ method: req.method, route: req.route?.path ?? "unknown", status: res.statusCode })
  );
  next();
}

// Expose for scraping:  app.get("/metrics", async (_, res) => res.end(await client.register.metrics()));
// Now p95 latency = histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))
```

### 3.3 Advanced — Distributed Tracing With OpenTelemetry

```typescript
// tracing.ts — load this FIRST (before express) so auto-instrumentation can patch modules.
import { NodeSDK } from "@opentelemetry/sdk-node";
import { getNodeAutoInstrumentations } from "@opentelemetry/auto-instrumentations-node";
import { OTLPTraceExporter } from "@opentelemetry/exporter-trace-otlp-http";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { ATTR_SERVICE_NAME } from "@opentelemetry/semantic-conventions";

const sdk = new NodeSDK({
  resource: resourceFromAttributes({ [ATTR_SERVICE_NAME]: "orders-api" }),
  traceExporter: new OTLPTraceExporter({ url: process.env.OTEL_EXPORTER_OTLP_ENDPOINT }),
  // Auto-instruments Express, pg, ioredis, http — spans for DB/cache/outbound calls for free.
  instrumentations: [getNodeAutoInstrumentations()],
});
sdk.start();

// Context (incl. trace_id) propagates across services via W3C `traceparent` header
// automatically on outbound HTTP — so a trace spans api → payments → ledger as one tree.
```

```typescript
// Add a custom span around business-critical work and attach attributes.
import { trace, SpanStatusCode } from "@opentelemetry/api";
const tracer = trace.getTracer("orders");

export async function chargeOrder(orderId: string, amountCents: number) {
  return tracer.startActiveSpan("charge_order", async (span) => {
    span.setAttribute("order.id", orderId);
    span.setAttribute("order.amount_cents", amountCents);
    try {
      return await paymentGateway.charge(orderId, amountCents);
    } catch (err: any) {
      span.recordException(err);
      span.setStatus({ code: SpanStatusCode.ERROR, message: err.message });
      throw err;
    } finally {
      span.end();
    }
  });
}
```

### 3.4 Production — SLO Burn-Rate Alerting + OTel Collector

```yaml
# Prometheus alerting on a 99.9% availability SLO using multi-window burn rate.
# Fast burn (page now) AND slow burn (ticket) — the Google SRE multi-burn-rate pattern.
groups:
  - name: slo-orders
    rules:
      - alert: OrdersErrorBudgetFastBurn
        # 14.4x burn over 1h means ~2% of the 30d budget gone in an hour.
        expr: |
          (1 - (sum(rate(http_request_duration_seconds_count{job="orders",status!~"5.."}[1h]))
              / sum(rate(http_request_duration_seconds_count{job="orders"}[1h])))) > (14.4 * 0.001)
        for: 2m
        labels: { severity: page }
        annotations: { summary: "Orders SLO fast burn — error budget evaporating" }
```

```yaml
# otel-collector.yaml — receive once, fan out to many backends (no vendor lock-in).
receivers:
  otlp: { protocols: { http: {}, grpc: {} } }
processors:
  batch: {}
  memory_limiter: { check_interval: 1s, limit_percentage: 80 }
exporters:
  prometheus: { endpoint: "0.0.0.0:8889" }   # metrics → Prometheus/Grafana
  otlphttp/tempo: { endpoint: "http://tempo:4318" }  # traces → Tempo/Jaeger
  loki: { endpoint: "http://loki:3100/loki/api/v1/push" }  # logs → Loki
service:
  pipelines:
    traces:  { receivers: [otlp], processors: [memory_limiter, batch], exporters: [otlphttp/tempo] }
    metrics: { receivers: [otlp], processors: [memory_limiter, batch], exporters: [prometheus] }
    logs:    { receivers: [otlp], processors: [memory_limiter, batch], exporters: [loki] }
```

---

## 4. Production Notes (the five angles)

### Performance
- **Sampling:** tracing every request at high QPS is expensive. Use tail-based sampling (keep all errors + slow traces, sample the rest) at the Collector — you get the interesting traces without the bill.
- Metrics cardinality is the silent killer: a label like `user_id` or `url` with unbounded values explodes your time-series database. Label by *route template*, not raw path.

### Reliability
- Observability must degrade gracefully: if the Collector is down, the app must not block or crash. Use async exporters with bounded queues that drop telemetry under pressure (you'd rather lose a metric than an order).
- Instrument the **golden signals** for every service from day one; you can't debug an incident with telemetry you didn't emit.

### Security
- **Redact** secrets/PII/tokens/card data before they reach logs — log leakage is a common breach vector (Module 11). Treat logs as a data store with the same access controls.

### Cost (FinOps angle)
- Telemetry is frequently a top-3 infra cost at scale. Control it with sampling, retention tiers (hot 7d / cold 90d), and cardinality budgets. "Log everything forever" is a six-figure mistake.

### Monitoring (the meta-practice)
- Alert on **symptoms users feel** (SLO burn, latency, error rate) — not causes (high CPU). Cause-based alerts create pager fatigue; symptom-based alerts fire when it matters.
- Every alert must be **actionable** and link to a runbook (Module 25 / incident-response). An alert nobody can act on is noise that trains people to ignore the pager.

---

## 5. Interview Questions

**Junior**
1. What are the three pillars of observability, and what is each best for?
2. Why use structured (JSON) logs instead of plain text?
3. Why alert on p99 latency instead of average latency?

**Mid-Level**
4. What is a correlation/trace ID and how does it help debug a distributed request?
5. Explain the difference between monitoring and observability.
6. What are the RED metrics and how would you instrument them for a service?

**Senior**
7. Design an observability strategy for a 15-service system. Where do logs/metrics/traces go, and how are they correlated?
8. What is an error budget and how does it change how a team ships?
9. Your tracing bill tripled. How do you cut cost without losing debuggability?

**Staff**
10. Roll out OpenTelemetry across 50 services with minimal per-team effort and no vendor lock-in. What's the architecture and the migration plan?
11. Design SLOs and multi-burn-rate alerting for a checkout flow, and explain how you'd defend the error-budget policy to product leadership pushing for more features.
12. How do you prevent metric-cardinality explosions org-wide as a platform concern?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Unstructured / free-text logs | "It's just a log line" | Can't query/aggregate at scale; useless in an incident | Structured JSON + correlation IDs from day one |
| Alerting on causes (CPU%) not symptoms | Easy to measure | Pager fatigue; real user pain missed | Alert on SLO burn / latency / error rate |
| Unbounded metric cardinality (user_id labels) | Convenient | TSDB blowup, cost spike, slow queries | Low-cardinality labels (route templates) |
| Averages instead of percentiles | Defaults | Tail latency (real UX) hidden | Track p50/p95/p99 histograms |
| No trace context propagation | Skipped header plumbing | Traces break at service boundaries | OTel auto-instrumentation + W3C traceparent |
| Logging secrets/PII | No redaction policy | Breach via log store | Redact at the logger; treat logs as sensitive |
| "Log everything forever" | Fear of missing data | Six-figure observability bills | Sampling + retention tiers + cardinality budgets |
| Vendor-locked instrumentation | Quick start with one SaaS | Painful, expensive migration later | Instrument with OpenTelemetry; swap backends freely |
