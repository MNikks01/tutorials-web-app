# Lab 03 (Advanced) — Full Prometheus + Grafana Monitoring Stack

## Objectives

- Add Grafana and node-exporter to the stack from Lab 02
- Connect Grafana to Prometheus as a data source
- Build a dashboard showing API request rate and memory usage

## Prerequisites

- Completed Lab 02 (API exposing `/metrics`, Prometheus scraping it)

## Steps

### Step 1: Add Grafana and node-exporter to `compose.yaml`

Add these services (alongside `prometheus`, all on `backend-net`):

```yaml
  grafana:
    image: grafana/grafana:latest
    ports:
      - "3001:3000"
    environment:
      GF_SECURITY_ADMIN_PASSWORD: admin
    networks:
      - backend-net
    depends_on:
      - prometheus

  node-exporter:
    image: prom/node-exporter:latest
    networks:
      - backend-net
```

Add `node-exporter` as a scrape target in `prometheus.yml`:

```yaml
scrape_configs:
  - job_name: 'api'
    static_configs:
      - targets: ['api:3000']
  - job_name: 'node-exporter'
    static_configs:
      - targets: ['node-exporter:9100']
  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']
```

### Step 2: Bring up the full stack

```bash
docker compose up -d --build
sleep 5
docker compose ps
```

### Step 3: Verify Prometheus targets

```bash
curl -s 'http://localhost:9090/api/v1/targets' | python3 -c "
import json,sys
data = json.load(sys.stdin)
for t in data['data']['activeTargets']:
    print(t['labels']['job'], '->', t['health'])
"
```

### Step 4: Log into Grafana and add Prometheus data source

```bash
# Open http://localhost:3001 (admin/admin)
# Or via API:
curl -s -X POST http://admin:admin@localhost:3001/api/datasources \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Prometheus",
    "type": "prometheus",
    "url": "http://prometheus:9090",
    "access": "proxy",
    "isDefault": true
  }' | python3 -m json.tool
```

### Step 5: Create a dashboard via API

```bash
cat > dashboard.json << 'EOF'
{
  "dashboard": {
    "title": "MERN API Overview",
    "panels": [
      {
        "title": "Request Rate (req/s)",
        "type": "timeseries",
        "gridPos": { "h": 8, "w": 12, "x": 0, "y": 0 },
        "targets": [
          { "expr": "rate(http_request_duration_seconds_count[1m])", "refId": "A" }
        ]
      },
      {
        "title": "API Memory Usage (bytes)",
        "type": "timeseries",
        "gridPos": { "h": 8, "w": 12, "x": 12, "y": 0 },
        "targets": [
          { "expr": "process_resident_memory_bytes{job=\"api\"}", "refId": "A" }
        ]
      },
      {
        "title": "p95 Request Latency",
        "type": "timeseries",
        "gridPos": { "h": 8, "w": 12, "x": 0, "y": 8 },
        "targets": [
          { "expr": "histogram_quantile(0.95, rate(http_request_duration_seconds_bucket[5m]))", "refId": "A" }
        ]
      },
      {
        "title": "Host CPU Usage",
        "type": "timeseries",
        "gridPos": { "h": 8, "w": 12, "x": 12, "y": 8 },
        "targets": [
          { "expr": "100 - (avg(rate(node_cpu_seconds_total{mode=\"idle\"}[1m])) * 100)", "refId": "A" }
        ]
      }
    ],
    "schemaVersion": 39,
    "refresh": "5s"
  },
  "overwrite": true
}
EOF

curl -s -X POST http://admin:admin@localhost:3001/api/dashboards/db \
  -H 'Content-Type: application/json' \
  -d @dashboard.json | python3 -m json.tool
```

### Step 6: Generate load and watch the dashboard

```bash
for i in $(seq 1 100); do curl -s localhost/api/products -o /dev/null; sleep 0.1; done &

# Open Grafana at http://localhost:3001, navigate to "MERN API Overview" dashboard
```

### Step 7: Set up an alert rule (Prometheus Alertmanager — conceptual)

```yaml
# alert.rules.yml (mount into prometheus container, reference in prometheus.yml under rule_files)
groups:
  - name: api-alerts
    rules:
      - alert: HighErrorRate
        expr: rate(http_request_duration_seconds_count{status=~"5.."}[5m]) > 0.05
        for: 5m
        labels:
          severity: critical
        annotations:
          summary: "API error rate above 5% for 5 minutes"
```

## Expected Output

- Step 3: all targets (`api`, `node-exporter`, `prometheus`) report `up`
- Step 5: dashboard created successfully (returns `"status": "success"`)
- Step 6: dashboard panels show live request rate, memory, latency, and CPU graphs updating

## Verification Checklist

- [ ] Grafana accessible at `localhost:3001`, Prometheus data source connected
- [ ] All 3 Prometheus targets `up`
- [ ] Dashboard shows 4 panels with live data
- [ ] Request rate panel visibly increases during Step 6's load generation
- [ ] (Discussion) Reviewed the alert rule in Step 7 — explain what it would do if wired to Alertmanager + Slack

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Grafana datasource creation fails (401) | Wrong default admin password | Confirm `GF_SECURITY_ADMIN_PASSWORD` matches the curl credentials |
| `node_cpu_seconds_total` metric missing | node-exporter needs host `/proc`, `/sys` mounts to report real host metrics | For lab purposes, container-internal metrics are sufficient; for real host metrics add volume mounts per node-exporter docs |
| Dashboard panels show "No data" | Metric names don't match (e.g., `job` label differs) | Check `prometheus.yml` `job_name` values match what's used in dashboard `expr` (e.g., `process_resident_memory_bytes{job="api"}`) |

## Cleanup

```bash
docker compose down -v
cd .. && rm -rf mern-production
```

## Reflection

You've now built a full observability stack: structured logs (Module 12), log rotation, Prometheus metrics from the application itself, host-level metrics via node-exporter, and Grafana dashboards tying it together — the same stack (in spirit) used to operate production services at scale. Module 15 turns to securing this entire system.
