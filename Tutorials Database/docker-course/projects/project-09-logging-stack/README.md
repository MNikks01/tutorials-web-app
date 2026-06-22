# Project 09 — Centralized Logging Stack

## Overview

Add centralized log aggregation to your MERN application using Grafana Loki + Promtail (a lighter-weight alternative to the ELK stack that pairs naturally with Project 08's Grafana). You'll structure your application logs as JSON, ship them to Loki, and build log-based dashboards/queries.

**Primary Modules:** 14 (Monitoring and Logs)

## Requirements

- Project 03/05's MERN stack
- Additional Compose services: `loki`, `promtail`
- (Optional, if you completed Project 08) the existing `grafana` service — Loki is a Grafana datasource

## Acceptance Criteria

- [ ] `api` logs structured JSON to stdout (one JSON object per line: `timestamp`, `level`, `message`, `requestId`, and relevant context) — using a library like `pino` is recommended
- [ ] Docker's `json-file` logging driver configured with `max-size`/`max-file` on every service (recap from Module 14)
- [ ] `promtail` configured to discover and tail container logs via the Docker service discovery mechanism, parsing the JSON structure
- [ ] `loki` configured as a Grafana datasource (provisioned, like Project 08)
- [ ] At least one Grafana "Explore" saved query or dashboard panel using LogQL to: filter by `level=error`, count errors per minute, and correlate a spike in errors with the metrics dashboard from Project 08 (if completed)
- [ ] Demonstrate request tracing: generate a `requestId` per incoming request (middleware), log it on every related log line, and show a LogQL query that retrieves all log lines for a single `requestId`
- [ ] README explains the trade-offs between this Loki/Promtail approach and an ELK/EFK stack (resource usage, query language, operational complexity) — base this on Module 14's comparison table

## Suggested Architecture

```mermaid
graph TB
    API[api - JSON logs to stdout] -->|json-file driver| DockerLogs[/var/lib/docker/containers/.../*.json/]
    DockerLogs --> Promtail[Promtail]
    Promtail -->|push| Loki[Loki]
    Loki --> Grafana[Grafana - Explore + Dashboards]
    Grafana -.correlate with.-> Prometheus[Prometheus - Project 08]
```

## Implementation Guide

1. Add `pino` (or similar) to your API; configure it to output JSON with `level`, `time`, `msg`, and a request-scoped `requestId` (generate via `crypto.randomUUID()` in middleware, attach to `req`, include in every log call for that request)
2. Add `loki` and `promtail` services to your Compose file
3. Write `promtail-config.yml` with Docker service discovery (`docker_sd_configs`) targeting your Docker socket, and a pipeline stage that parses the JSON log lines and extracts `level`/`requestId` as labels (be careful: high-cardinality labels like unique `requestId` values should NOT become Loki labels — extract them for filtering within log content instead, not as indexed labels)
4. Add Loki as a Grafana datasource (provisioning file, as in Project 08)
5. In Grafana Explore, write LogQL queries:
   - `{container="project09-api"} | json | level="error"`
   - `count_over_time({container="project09-api"} | json | level="error" [1m])`
   - `{container="project09-api"} | json | requestId="<some-uuid>"`
6. Generate some errors deliberately (e.g., a `/error` endpoint that throws), confirm they appear in Loki with the correct `requestId`, and trace a single request's full log trail
7. Write the comparison section in your README: Loki/Promtail vs ELK/EFK — when would you choose each?

## Stretch Goals

- Add an alert rule in Grafana based on a LogQL query (e.g., "alert if error log rate exceeds N per minute") — this uses Loki as an alert data source, distinct from Prometheus alerts in Project 08
- Ship logs from MULTIPLE services (client's Nginx access logs + api's JSON logs) and build a dashboard showing both
- Research and document how this would change in Kubernetes (Module 20) — Promtail's DaemonSet pattern vs its Docker service-discovery pattern
