# Project 08 — Monitoring Stack (Prometheus + Grafana)

## Overview

Add a full monitoring stack to your MERN application: instrument the API with custom Prometheus metrics, scrape them, visualize them in Grafana dashboards, and configure an alert.

**Primary Modules:** 14 (Monitoring and Logs)

## Requirements

- Project 03/05's MERN stack (or any API you've containerized)
- Additional Compose services: `prometheus`, `grafana`, `node-exporter`, optionally `cadvisor`

## Acceptance Criteria

- [ ] `api` exposes a `/metrics` endpoint via `prom-client`, including:
  - Default Node.js metrics (`collectDefaultMetrics`)
  - A custom `Histogram` for HTTP request duration, labeled by method/route/status code
  - A custom `Counter` for total requests
- [ ] `prometheus.yml` configured to scrape `api:3000/metrics`, `node-exporter:9100`, and (optionally) `cadvisor:8080`
- [ ] Grafana provisioned with the Prometheus datasource automatically (via provisioning files, not manual UI clicks)
- [ ] At least one custom Grafana dashboard with 4+ panels: request rate, request duration (p50/p95/p99 from the histogram), error rate (4xx/5xx), and container memory/CPU (from cAdvisor or node-exporter)
- [ ] Dashboard provisioned as JSON (committed to your repo), not created manually and left only in Grafana's database
- [ ] At least one Alertmanager rule (e.g., "alert if p95 latency > 500ms for 5 minutes" or "alert if error rate > 5%") — demonstrate it firing by artificially triggering the condition (e.g., a `/slow` endpoint that sleeps, hammered with load)
- [ ] README with screenshots of the dashboard under normal load and under the alert-triggering condition

## Suggested Architecture

```mermaid
graph TB
    API[api - /metrics endpoint] -->|scrape every 15s| Prom[Prometheus]
    NodeExp[node-exporter] -->|scrape| Prom
    cAdvisor[cAdvisor] -->|scrape| Prom
    Prom --> Grafana[Grafana - dashboards]
    Prom --> AM[Alertmanager]
    AM -->|notification| Notify[Webhook / Email / Slack]
```

## Implementation Guide

1. Add `prom-client` to your API; create middleware that records request duration into a `Histogram` for every request (Module 14's lab pattern)
2. Add `prometheus`, `grafana`, `node-exporter`, `cadvisor` services to your Compose file (or a separate `docker-compose.monitoring.yml` you run alongside the main stack)
3. Write `prometheus.yml` with scrape configs for all three/four targets
4. Write Grafana provisioning files: `datasources/prometheus.yml` (auto-add Prometheus datasource) and `dashboards/dashboard.yml` (auto-load dashboard JSON from a mounted directory)
5. Build your dashboard: either hand-write the JSON or build it in the Grafana UI first, then export it and commit the JSON
6. Generate load: use `autocannon`, `hey`, or a simple loop of `curl` requests, including some that hit a deliberately slow endpoint
7. Write an Alertmanager rule file and configure Prometheus to use it; trigger the alert condition and capture the firing alert (Alertmanager UI screenshot, or webhook payload if you wired one up)
8. Document the whole stack, including how to bring it up alongside your main application

## Stretch Goals

- Add a Loki + Promtail pipeline alongside Prometheus so logs and metrics are correlated in the same Grafana instance (bridges into Project 09)
- Add a synthetic uptime check (Blackbox Exporter) hitting your API's `/health` endpoint from outside the Docker network
- Write a runbook (`RUNBOOK.md`) describing what an on-call engineer should do when each alert fires
