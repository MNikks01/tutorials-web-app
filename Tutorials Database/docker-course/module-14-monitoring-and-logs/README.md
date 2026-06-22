# Module 14 — Monitoring and Logs

## Folder Structure

```
module-14-monitoring-and-logs/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

Once your MERN stack (Module 13) is running, you need to know: is it healthy? what's it doing? what went wrong? This module covers Docker logging drivers, centralized log aggregation, and basic metrics monitoring with Prometheus and Grafana.

---

## 2. Why This Topic Exists

`docker logs api` works great for one container on one host. In production with multiple hosts, restarting containers, and dozens of services, you need: logs that survive container removal, logs searchable across all services/instances, and metrics (CPU, memory, request rates, error rates) visualized over time with alerting.

---

## 3. Problem It Solves

- "A container crashed and got replaced — where did its logs go?" → centralized logging
- "Is my API using too much memory? Is it about to OOM?" → metrics + monitoring
- "How do I get alerted when error rates spike?" → Prometheus alerting rules / Grafana alerts

---

## 4. Internal Architecture — Logging

```mermaid
graph LR
    App[Container stdout/stderr] --> Driver[Docker Logging Driver]
    Driver -->|json-file default| LocalDisk["/var/lib/docker/containers/.../*.json"]
    Driver -->|awslogs| CloudWatch[AWS CloudWatch Logs]
    Driver -->|fluentd| Fluentd[Fluentd/Fluent Bit]
    Fluentd --> ES[(Elasticsearch)]
    Fluentd --> Loki[(Grafana Loki)]
    ES --> Kibana[Kibana]
    Loki --> Grafana[Grafana]
```

Every container's stdout/stderr is captured by the **Docker daemon's logging driver** — this is configurable per-container or daemon-wide, and is *why* Module 12 emphasized logging to stdout/stderr rather than files.

---

## 5. Logging Drivers

```bash
# Default
docker run --log-driver json-file ...

# View configured driver
docker inspect api --format '{{.HostConfig.LogConfig.Type}}'

# Limit log file size/rotation (json-file)
docker run --log-driver json-file \
  --log-opt max-size=10m \
  --log-opt max-file=3 \
  myapp
```

**Common drivers:**

| Driver | Use Case |
|---|---|
| `json-file` (default) | Local dev, `docker logs` works |
| `local` | Improved default, better performance/rotation than json-file |
| `awslogs` | Send directly to AWS CloudWatch Logs (Module 19) |
| `fluentd` | Forward to a Fluentd collector for processing/routing |
| `none` | Disable logging (rare, for very high-throughput, performance-critical containers with their own logging) |

**Compose example with log rotation:**
```yaml
services:
  api:
    build: ./api
    logging:
      driver: json-file
      options:
        max-size: "10m"
        max-file: "3"
```

---

## 6. Centralized Logging — ELK/EFK Stack Pattern

```mermaid
graph TB
    subgraph "Each Host"
        C1[api container] --> FB[Fluent Bit sidecar/daemon]
        C2[mongo container] --> FB
    end
    FB -->|forward| ES[(Elasticsearch)]
    ES --> Kibana[Kibana - search/visualize]
```

**Compose snippet adding Fluent Bit:**
```yaml
services:
  api:
    build: ./api
    logging:
      driver: fluentd
      options:
        fluentd-address: localhost:24224
        tag: api

  fluent-bit:
    image: fluent/fluent-bit:2.2
    ports:
      - "24224:24224"
    volumes:
      - ./fluent-bit.conf:/fluent-bit/etc/fluent-bit.conf
```

**Modern alternative:** Grafana Loki + Promtail — "like Prometheus, but for logs" — lighter weight than ELK, integrates directly with Grafana dashboards.

---

## 7. Metrics with Prometheus

**Architecture:**

```mermaid
graph LR
    API["api container<br/>exposes /metrics"] -->|scrape every 15s| Prom[Prometheus]
    Mongo[mongo-exporter] -->|scrape| Prom
    NodeExp[node-exporter<br/>host metrics] -->|scrape| Prom
    Prom --> Grafana[Grafana Dashboards]
    Prom --> AlertManager[Alertmanager -> Slack/PagerDuty]
```

**Express app exposing Prometheus metrics** (`prom-client`):
```javascript
const express = require('express');
const client = require('prom-client');

const app = express();
const register = new client.Registry();
client.collectDefaultMetrics({ register }); // CPU, memory, event loop lag, etc.

const httpRequestDuration = new client.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status'],
});
register.registerMetric(httpRequestDuration);

app.use((req, res, next) => {
  const end = httpRequestDuration.startTimer();
  res.on('finish', () => {
    end({ method: req.method, route: req.path, status: res.statusCode });
  });
  next();
});

app.get('/metrics', async (req, res) => {
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

app.listen(3000);
```

**`prometheus.yml`:**
```yaml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'api'
    static_configs:
      - targets: ['api:3000']
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']
```

**Compose addition:**
```yaml
services:
  prometheus:
    image: prom/prometheus:latest
    volumes:
      - ./prometheus.yml:/etc/prometheus/prometheus.yml
    ports:
      - "9090:9090"
    networks:
      - backend-net

  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    networks:
      - backend-net

  node-exporter:
    image: prom/node-exporter:latest
    networks:
      - backend-net
```

---

## 8. `docker stats` — Quick Resource Monitoring

```bash
docker stats                          # live stream, all containers
docker stats --no-stream              # one-shot snapshot
docker stats api mongo redis          # specific containers
docker stats --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}"
```

Useful for quick checks but not a substitute for Prometheus's historical data and alerting.

---

## 9. Container Health vs Application Metrics

| Layer | Tool | Answers |
|---|---|---|
| Container health | `HEALTHCHECK` / `docker inspect ... .State.Health` | Is the process alive and responding? (binary) |
| Resource usage | `docker stats`, cAdvisor, node-exporter | CPU/memory/network/disk per container |
| Application metrics | `prom-client` custom metrics | Request rates, latencies, error rates, business metrics (orders/sec) |
| Logs | Logging driver + aggregator | What happened, in detail, for debugging |

All four layers are needed for production observability — they answer different questions.

---

## 10. Real-World Use Cases

- An on-call engineer gets a Grafana alert: "API p99 latency > 2s for 5 minutes" → checks Grafana dashboard (correlate with deploy time?) → checks centralized logs for errors around that time → checks `docker stats`/Prometheus for resource exhaustion
- cAdvisor (Container Advisor) commonly runs as a daemonset/sidecar to feed per-container metrics into Prometheus

---

## 11. Production Use Cases

- AWS: CloudWatch Container Insights (ECS/EKS) provides metrics+logs without self-hosting Prometheus/ELK — trade-off is cost and AWS lock-in vs operational simplicity
- Self-hosted: Prometheus + Grafana + Loki ("PLG stack") is a popular lightweight, open-source combination

---

## 12. Common Mistakes

1. Relying solely on `docker logs` in production — logs are lost when containers are removed/replaced
2. No log rotation configured — `/var/lib/docker/containers/.../*.json` files grow unbounded and can fill disk
3. Only monitoring "is the container running" (liveness) without application-level metrics — a container can be "running" while the app inside is deadlocked or returning 500s
4. Logging at DEBUG level in production — excessive log volume, cost, and noise
5. Not correlating logs with metrics (no request IDs/trace IDs to connect a slow request in metrics to its logs)

---

## 13. Best Practices

- Always configure log rotation (`max-size`, `max-file`) even in dev
- Structured JSON logs with consistent fields (timestamp, level, service, requestId)
- Expose `/metrics` (Prometheus format) from every service
- Use `docker stats` for quick local checks, Prometheus/Grafana for anything beyond a single host
- Include request IDs that appear in both logs and trace/metric labels for correlation

---

## 14. Security Considerations

- Don't log sensitive data (passwords, tokens, PII) — even in "debug" logs, since centralized log stores often have broader access than the application itself
- Secure access to Grafana/Kibana/Prometheus dashboards (these often expose internal architecture details and sometimes sensitive metrics)
- `/metrics` endpoints should not be publicly exposed — internal network only (recall Module 08's network isolation)

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Configure log rotation, explore `docker logs` and `docker stats`
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Add Prometheus metrics to the MERN API and scrape them
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Full Prometheus + Grafana stack with a dashboard for the MERN app

---

## Assignments

1. Add `prom-client` to the Module 13 API and expose `/metrics`. Confirm Prometheus scrapes it successfully.
2. Configure `json-file` log rotation for all services in `compose.yaml` (`max-size: 10m`, `max-file: 3`).
3. Build a Grafana dashboard showing: request rate, error rate (5xx), p95 latency, and container memory usage for the `api` service.
4. Write an Alertmanager rule that fires if the `api`'s error rate exceeds 5% over 5 minutes.

---

## Interview Questions

**Q1: What happens to a container's logs when the container is removed?**
> By default (json-file driver), logs are stored under `/var/lib/docker/containers/<id>/` on the host and are deleted along with the container. In production, a logging driver (awslogs, fluentd) or a log-shipping sidecar/daemon should forward logs to a centralized store before the container is removed.

**Q2: What's the difference between a container healthcheck and Prometheus metrics?**
> A healthcheck is a binary signal (healthy/unhealthy) based on a single command's exit code, used by the orchestrator for restart/routing decisions. Prometheus metrics are quantitative time-series data (request rates, latencies, custom business metrics) used for dashboards, trend analysis, and alerting on thresholds — much richer than a binary health signal.

**Q3: Why is logging to stdout/stderr (rather than files) considered a best practice in containers?**
> Docker's logging drivers automatically capture stdout/stderr and can route them to centralized systems (CloudWatch, Fluentd, etc.) without any in-container configuration. Logging to files inside the container ties logs to that container's ephemeral filesystem (Module 07) — they're lost on removal and require extra tooling (bind mounts, sidecars) to extract.

**Q4: How would you debug a memory leak in a containerized Node.js app using the tools from this module?**
> Use `docker stats` or Prometheus's `process_resident_memory_bytes` (from `prom-client`'s default metrics) to confirm memory grows over time without bound. Correlate with request volume from custom metrics (is it per-request growth?). Use logs to identify if specific endpoints/operations correlate with memory spikes. For deep analysis, take heap snapshots (`--inspect` + Chrome DevTools, or `heapdump` package) — though this typically requires temporarily attaching to the container differently than production.

**Q5: What's the PLG stack and how does it differ from ELK?**
> PLG = Prometheus (metrics) + Loki (logs) + Grafana (visualization for both). Loki indexes only metadata/labels (not full text), making it more lightweight than Elasticsearch's full-text indexing (ELK = Elasticsearch + Logstash + Kibana). PLG is popular for its lower resource footprint and unified Grafana UI for both metrics and logs.

---

## Advanced Concepts

- **Distributed tracing** (OpenTelemetry, Jaeger): trace a single request across `client` → `api` → `mongo`/`redis`, essential once you move to microservices
- **cAdvisor**: Google's container resource usage collector, commonly paired with Prometheus for per-container metrics without app-level instrumentation
- **SLOs/SLIs/Error budgets**: formalizing "how reliable does this service need to be" using the metrics from this module

---

## Summary

- Docker logging drivers determine where stdout/stderr goes — configure rotation always, centralize in production
- `docker stats` for quick checks; Prometheus + Grafana for real observability
- Four observability layers: container health, resource metrics, application metrics, logs — all needed
- Never log secrets; secure dashboard access

**Next:** [Module 15 — Security](../module-15-security/README.md) — vulnerabilities, least privilege, secrets, supply chain.
