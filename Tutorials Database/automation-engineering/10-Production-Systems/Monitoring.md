# Monitoring Automation Systems

You cannot improve what you cannot measure. Monitoring for automation systems is different from monitoring APIs — you care about execution success rates, queue depths, and workflow-level SLOs, not just HTTP response codes.

## What to Monitor in Automation Systems

```
Layer 1 — Infrastructure
  ├── CPU, memory, disk on the host
  ├── Container health (are processes running?)
  └── Network connectivity (can n8n reach external services?)

Layer 2 — Platform
  ├── n8n process uptime
  ├── PostgreSQL query latency and connection pool usage
  └── Redis queue depth and memory usage

Layer 3 — Application
  ├── Workflow execution count (per workflow, per time window)
  ├── Execution success/failure rate
  ├── Execution duration (p50, p95, p99)
  └── Queue depth (pending executions in Redis)

Layer 4 — Business
  ├── Critical workflow last-run time
  ├── Data volume processed
  └── Error rate vs. SLO threshold
```

---

## n8n Metrics Endpoint

n8n exposes Prometheus metrics at `/metrics` when enabled:

```bash
# Enable in environment variables
N8N_METRICS=true
N8N_METRICS_PREFIX=n8n_  # default prefix for all metrics
N8N_METRICS_INCLUDE_WORKFLOW_ID_LABEL=true
N8N_METRICS_INCLUDE_NODE_TYPE_LABEL=true
N8N_METRICS_INCLUDE_CREDENTIAL_TYPE_LABEL=false  # can create high cardinality
```

```bash
# Test that metrics are being exposed
curl http://localhost:5678/metrics | head -50

# Key metrics to look for
curl -s http://localhost:5678/metrics | grep -E "n8n_(workflow|execution|queue)"
```

### Available n8n Metrics

```
# Workflow executions started (counter)
n8n_workflow_executions_total{status="success",workflow_id="1"}

# Workflow execution duration (histogram)
n8n_workflow_execution_duration_seconds_bucket{le="0.5",workflow_id="1"}
n8n_workflow_execution_duration_seconds_sum{workflow_id="1"}
n8n_workflow_execution_duration_seconds_count{workflow_id="1"}

# Active executions currently running (gauge)
n8n_active_workflow_executions

# Queue depth (requires queue mode)
n8n_queue_bull_active_count
n8n_queue_bull_waiting_count
n8n_queue_bull_completed_count
n8n_queue_bull_failed_count

# HTTP server metrics
n8n_http_request_duration_seconds_bucket
n8n_http_requests_total
```

---

## Full Monitoring Stack with Docker Compose

This extends your production compose file with Prometheus + Grafana + Alertmanager:

```yaml
# docker-compose.monitoring.yml
# Run with: docker compose -f docker-compose.yml -f docker-compose.monitoring.yml up -d

version: '3.8'

services:
  prometheus:
    image: prom/prometheus:v2.48.0
    container_name: prometheus
    restart: unless-stopped
    command:
      - '--config.file=/etc/prometheus/prometheus.yml'
      - '--storage.tsdb.path=/prometheus'
      - '--storage.tsdb.retention.time=30d'
      - '--web.enable-lifecycle'
      - '--web.enable-admin-api'
    volumes:
      - ./monitoring/prometheus/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./monitoring/prometheus/rules:/etc/prometheus/rules:ro
      - prometheus_data:/prometheus
    networks:
      - automation_net
    ports:
      - "9090:9090"
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:9090/-/healthy"]
      interval: 30s
      timeout: 10s
      retries: 3

  grafana:
    image: grafana/grafana:10.2.0
    container_name: grafana
    restart: unless-stopped
    environment:
      - GF_SECURITY_ADMIN_USER=${GRAFANA_USER:-admin}
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
      - GF_USERS_ALLOW_SIGN_UP=false
      - GF_SERVER_ROOT_URL=https://monitoring.yourdomain.com
      - GF_SMTP_ENABLED=true
      - GF_SMTP_HOST=${SMTP_HOST}
      - GF_SMTP_USER=${SMTP_USER}
      - GF_SMTP_PASSWORD=${SMTP_PASSWORD}
      - GF_SMTP_FROM_ADDRESS=grafana@yourdomain.com
    volumes:
      - grafana_data:/var/lib/grafana
      - ./monitoring/grafana/provisioning:/etc/grafana/provisioning:ro
    ports:
      - "3000:3000"
    networks:
      - automation_net
    depends_on:
      - prometheus
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:3000/api/health || exit 1"]
      interval: 30s
      timeout: 10s
      retries: 3

  alertmanager:
    image: prom/alertmanager:v0.26.0
    container_name: alertmanager
    restart: unless-stopped
    command:
      - '--config.file=/etc/alertmanager/alertmanager.yml'
      - '--storage.path=/alertmanager'
    volumes:
      - ./monitoring/alertmanager/alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro
      - alertmanager_data:/alertmanager
    ports:
      - "9093:9093"
    networks:
      - automation_net

  # Node exporter for host metrics
  node_exporter:
    image: prom/node-exporter:v1.7.0
    container_name: node_exporter
    restart: unless-stopped
    command:
      - '--path.procfs=/host/proc'
      - '--path.rootfs=/rootfs'
      - '--path.sysfs=/host/sys'
      - '--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)'
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    networks:
      - automation_net
    ports:
      - "9100:9100"

  # Postgres exporter for database metrics
  postgres_exporter:
    image: prometheuscommunity/postgres-exporter:v0.15.0
    container_name: postgres_exporter
    restart: unless-stopped
    environment:
      - DATA_SOURCE_NAME=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}?sslmode=disable
    networks:
      - automation_net
    depends_on:
      - postgres

  # Redis exporter for queue metrics
  redis_exporter:
    image: oliver006/redis_exporter:v1.55.0
    container_name: redis_exporter
    restart: unless-stopped
    environment:
      - REDIS_ADDR=redis:6379
      - REDIS_PASSWORD=${REDIS_PASSWORD}
    networks:
      - automation_net
    depends_on:
      - redis

volumes:
  prometheus_data:
  grafana_data:
  alertmanager_data:
```

---

## Prometheus Configuration

```yaml
# monitoring/prometheus/prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s
  external_labels:
    cluster: 'production'
    environment: 'prod'

alerting:
  alertmanagers:
    - static_configs:
        - targets: ['alertmanager:9093']

rule_files:
  - /etc/prometheus/rules/*.yml

scrape_configs:
  - job_name: 'n8n'
    static_configs:
      - targets: ['n8n:5678']
    metrics_path: '/metrics'
    scrape_interval: 15s

  - job_name: 'node'
    static_configs:
      - targets: ['node_exporter:9100']

  - job_name: 'postgres'
    static_configs:
      - targets: ['postgres_exporter:9187']

  - job_name: 'redis'
    static_configs:
      - targets: ['redis_exporter:9121']

  - job_name: 'prometheus'
    static_configs:
      - targets: ['localhost:9090']
```

---

## Alerting Rules

```yaml
# monitoring/prometheus/rules/n8n_alerts.yml
groups:
  - name: n8n_alerts
    interval: 1m
    rules:
      # n8n is down
      - alert: N8nDown
        expr: up{job="n8n"} == 0
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "n8n is down"
          description: "n8n has been unreachable for 2 minutes"

      # High failure rate
      - alert: HighWorkflowFailureRate
        expr: |
          (
            rate(n8n_workflow_executions_total{status="error"}[5m])
            /
            rate(n8n_workflow_executions_total[5m])
          ) > 0.1
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "Workflow failure rate above 10%"
          description: "Failure rate is {{ $value | humanizePercentage }} for workflow {{ $labels.workflow_id }}"

      # Critical failure rate
      - alert: CriticalWorkflowFailureRate
        expr: |
          (
            rate(n8n_workflow_executions_total{status="error"}[5m])
            /
            rate(n8n_workflow_executions_total[5m])
          ) > 0.25
        for: 2m
        labels:
          severity: critical
        annotations:
          summary: "Workflow failure rate above 25%"
          description: "Failure rate is {{ $value | humanizePercentage }}"

      # Queue backing up
      - alert: QueueDepthHigh
        expr: n8n_queue_bull_waiting_count > 100
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "n8n queue depth is high"
          description: "{{ $value }} executions waiting in queue"

      # Slow executions
      - alert: SlowWorkflowExecution
        expr: |
          histogram_quantile(0.95,
            rate(n8n_workflow_execution_duration_seconds_bucket[10m])
          ) > 300
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Workflow p95 duration over 5 minutes"

      # Database connections exhausted
      - alert: PostgresConnectionsHigh
        expr: |
          pg_stat_activity_count / pg_settings_max_connections > 0.8
        for: 5m
        labels:
          severity: warning
        annotations:
          summary: "PostgreSQL connection pool above 80%"

      # Host disk filling up
      - alert: DiskSpaceRunningOut
        expr: |
          (node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"}) < 0.15
        for: 10m
        labels:
          severity: warning
        annotations:
          summary: "Disk space below 15%"
          description: "Only {{ $value | humanizePercentage }} disk space remaining"
```

---

## Alertmanager Configuration

```yaml
# monitoring/alertmanager/alertmanager.yml
global:
  resolve_timeout: 5m
  slack_api_url: 'https://hooks.slack.com/services/YOUR/SLACK/WEBHOOK'

templates:
  - '/etc/alertmanager/templates/*.tmpl'

route:
  group_by: ['alertname', 'severity']
  group_wait: 30s
  group_interval: 5m
  repeat_interval: 4h
  receiver: 'slack-default'

  routes:
    # Critical alerts go to PagerDuty AND Slack
    - match:
        severity: critical
      receiver: 'pagerduty-critical'
      continue: true  # also send to Slack

    # Warning alerts go to Slack only
    - match:
        severity: warning
      receiver: 'slack-warnings'

receivers:
  - name: 'slack-default'
    slack_configs:
      - channel: '#automation-alerts'
        send_resolved: true
        title: '{{ if eq .Status "firing" }}:red_circle:{{ else }}:white_check_mark:{{ end }} {{ .CommonAnnotations.summary }}'
        text: >-
          {{ range .Alerts }}
          *Alert:* {{ .Annotations.summary }}
          *Description:* {{ .Annotations.description }}
          *Severity:* {{ .Labels.severity }}
          *Started:* {{ .StartsAt | since }}
          {{ end }}

  - name: 'slack-warnings'
    slack_configs:
      - channel: '#automation-alerts'
        send_resolved: true
        title: ':warning: {{ .CommonAnnotations.summary }}'

  - name: 'pagerduty-critical'
    pagerduty_configs:
      - routing_key: 'YOUR_PAGERDUTY_INTEGRATION_KEY'
        description: '{{ .CommonAnnotations.summary }}'
        severity: 'critical'
        details:
          firing: '{{ .Alerts.Firing | len }}'
          description: '{{ .CommonAnnotations.description }}'

inhibit_rules:
  # Suppress warnings if critical is already firing for same alert
  - source_match:
      severity: 'critical'
    target_match:
      severity: 'warning'
    equal: ['alertname']
```

---

## Grafana Dashboard JSON

Import this dashboard for n8n overview:

```json
{
  "title": "n8n Automation Overview",
  "uid": "n8n-overview",
  "time": { "from": "now-6h", "to": "now" },
  "refresh": "30s",
  "panels": [
    {
      "id": 1,
      "title": "Executions per Minute",
      "type": "stat",
      "gridPos": { "h": 4, "w": 6, "x": 0, "y": 0 },
      "targets": [{
        "expr": "sum(rate(n8n_workflow_executions_total[5m])) * 60",
        "legendFormat": "Executions/min"
      }]
    },
    {
      "id": 2,
      "title": "Success Rate",
      "type": "gauge",
      "gridPos": { "h": 4, "w": 6, "x": 6, "y": 0 },
      "fieldConfig": {
        "defaults": {
          "unit": "percentunit",
          "thresholds": {
            "steps": [
              { "value": 0, "color": "red" },
              { "value": 0.9, "color": "yellow" },
              { "value": 0.99, "color": "green" }
            ]
          }
        }
      },
      "targets": [{
        "expr": "sum(rate(n8n_workflow_executions_total{status='success'}[5m])) / sum(rate(n8n_workflow_executions_total[5m]))",
        "legendFormat": "Success Rate"
      }]
    },
    {
      "id": 3,
      "title": "Queue Depth",
      "type": "stat",
      "gridPos": { "h": 4, "w": 6, "x": 12, "y": 0 },
      "fieldConfig": {
        "defaults": {
          "thresholds": {
            "steps": [
              { "value": 0, "color": "green" },
              { "value": 50, "color": "yellow" },
              { "value": 100, "color": "red" }
            ]
          }
        }
      },
      "targets": [{
        "expr": "n8n_queue_bull_waiting_count",
        "legendFormat": "Waiting"
      }]
    },
    {
      "id": 4,
      "title": "Execution Duration (p95)",
      "type": "stat",
      "gridPos": { "h": 4, "w": 6, "x": 18, "y": 0 },
      "fieldConfig": { "defaults": { "unit": "s" } },
      "targets": [{
        "expr": "histogram_quantile(0.95, sum(rate(n8n_workflow_execution_duration_seconds_bucket[10m])) by (le))",
        "legendFormat": "p95 duration"
      }]
    },
    {
      "id": 5,
      "title": "Executions by Status Over Time",
      "type": "timeseries",
      "gridPos": { "h": 8, "w": 12, "x": 0, "y": 4 },
      "targets": [
        {
          "expr": "sum by(status) (rate(n8n_workflow_executions_total[5m])) * 60",
          "legendFormat": "{{ status }}"
        }
      ]
    },
    {
      "id": 6,
      "title": "Top 10 Workflows by Failure Count",
      "type": "table",
      "gridPos": { "h": 8, "w": 12, "x": 12, "y": 4 },
      "targets": [{
        "expr": "topk(10, sum by(workflow_id) (increase(n8n_workflow_executions_total{status='error'}[1h])))",
        "legendFormat": "{{ workflow_id }}",
        "instant": true,
        "format": "table"
      }]
    },
    {
      "id": 7,
      "title": "Queue Activity",
      "type": "timeseries",
      "gridPos": { "h": 8, "w": 12, "x": 0, "y": 12 },
      "targets": [
        { "expr": "n8n_queue_bull_waiting_count", "legendFormat": "Waiting" },
        { "expr": "n8n_queue_bull_active_count", "legendFormat": "Active" },
        { "expr": "rate(n8n_queue_bull_completed_count[5m])*60", "legendFormat": "Completed/min" },
        { "expr": "rate(n8n_queue_bull_failed_count[5m])*60", "legendFormat": "Failed/min" }
      ]
    },
    {
      "id": 8,
      "title": "PostgreSQL Connections",
      "type": "timeseries",
      "gridPos": { "h": 8, "w": 12, "x": 12, "y": 12 },
      "targets": [
        { "expr": "pg_stat_activity_count", "legendFormat": "Active connections" },
        { "expr": "pg_settings_max_connections", "legendFormat": "Max connections" }
      ]
    }
  ]
}
```

---

## Uptime Monitoring (External)

External uptime monitoring catches infrastructure failures that Prometheus (running on the same host) would miss:

### Healthchecks.io Integration

```bash
# Add to your most critical workflows as a final step
# Ping URL: https://hc-ping.com/YOUR-UUID

# In n8n HTTP Request node:
# URL: https://hc-ping.com/{{ $env.HEALTHCHECK_UUID }}
# Method: GET

# Ping on failure (send /fail signal)
# URL: https://hc-ping.com/{{ $env.HEALTHCHECK_UUID }}/fail

# Ping with execution count in body
# URL: https://hc-ping.com/YOUR-UUID
# Body: Processed {{ $json.count }} records
```

### UptimeRobot Configuration

```
Monitor Type: HTTP(s)
URL: https://automation.yourdomain.com/healthz
Monitoring Interval: 5 minutes
Alert Contacts: your-email, slack-webhook

# Custom keyword monitoring
Keyword: "status":"ok"
Alert if keyword not found: Yes
```

---

## SLIs and SLOs for Automation

**SLI (Service Level Indicator)** — what you measure.
**SLO (Service Level Objective)** — the target threshold.

```
SLI: Workflow execution success rate
SLO: 99.5% of executions succeed over any 30-day window
Error Budget: 0.5% failure rate = ~3.6 hours of failures per 30 days

SLI: Critical workflow end-to-end latency (p95)
SLO: p95 < 60 seconds for scheduled workflows
Error Budget: 5% of executions may exceed 60s

SLI: Webhook response time
SLO: 99% of webhooks acknowledged within 200ms
Error Budget: 1% may exceed threshold

SLI: Workflow queue wait time
SLO: 95% of queued executions start within 30 seconds
Error Budget: 5% may wait longer
```

```yaml
# Prometheus recording rules for SLO tracking
groups:
  - name: slo_recording_rules
    rules:
      # 30-day success rate
      - record: n8n:workflow_success_rate:30d
        expr: |
          sum(increase(n8n_workflow_executions_total{status="success"}[30d]))
          /
          sum(increase(n8n_workflow_executions_total[30d]))

      # Error budget burn rate (1 = burning at exactly the allowed rate)
      - record: n8n:error_budget_burn_rate:1h
        expr: |
          (1 - sum(rate(n8n_workflow_executions_total{status="success"}[1h]))
               / sum(rate(n8n_workflow_executions_total[1h])))
          / (1 - 0.995)  # 0.995 = SLO target
```

---

## Common Mistakes

**1. Only monitoring infrastructure, not workflow outcomes**
CPU at 5% doesn't mean your workflows are succeeding. Always monitor execution-level metrics.

**2. Not setting up alerting before you need it**
The first time you find out n8n is down shouldn't be an angry Slack message from a stakeholder.

**3. Alert fatigue from noisy alerts**
If you're getting 50 alerts a day, people start ignoring them. Tune thresholds ruthlessly.
Add `for: 5m` to alerts so transient spikes don't page you.

**4. Not tracking queue depth**
Queue depth is your early warning for processing bottlenecks before they become failures.

**5. Missing the `start_period` in Prometheus scrape timing**
After a restart, n8n takes time to start. Configure `start_period` and don't alert for the first 2 minutes.

---

## Further Reading

- [n8n metrics documentation](https://docs.n8n.io/hosting/configuration/environment-variables/endpoints/)
- [Prometheus alerting best practices](https://prometheus.io/docs/practices/alerting/)
- [Grafana dashboard best practices](https://grafana.com/docs/grafana/latest/dashboards/build-dashboards/best-practices/)
- [Google SRE Book — SLOs chapter](https://sre.google/sre-book/service-level-objectives/)
- [Alertmanager routing configuration](https://prometheus.io/docs/alerting/latest/configuration/)
