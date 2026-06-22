# Centralized Logging for Automation Systems

Logs are your time machine. When a workflow fails at 3am processing a critical payroll run, logs tell you exactly what happened, in what order, and why. Centralized logging means you can search across all containers from a single interface instead of SSHing into boxes and grepping files.

## Logging Architecture

```
┌───────────────────────────────────────────────────────────────┐
│                    Log Collection Stack                       │
│                                                               │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────┐  │
│  │   n8n    │  │  nginx   │  │ postgres │  │    redis     │  │
│  │  stdout  │  │   logs   │  │   logs   │  │    logs      │  │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └──────┬───────┘  │
│       │             │              │               │          │
│       └──────────────┴──────────────┴───────────────┘          │
│                          │                                    │
│                    ┌─────▼──────┐                             │
│                    │  Promtail  │  (log scraper)              │
│                    │  or Alloy  │                             │
│                    └─────┬──────┘                             │
│                          │                                    │
│                    ┌─────▼──────┐                             │
│                    │    Loki    │  (log storage & index)      │
│                    │            │                             │
│                    └─────┬──────┘                             │
│                          │                                    │
│                    ┌─────▼──────┐                             │
│                    │  Grafana   │  (search & visualization)   │
│                    │            │                             │
│                    └────────────┘                             │
└───────────────────────────────────────────────────────────────┘
```

---

## n8n Log Configuration

### Log Levels

```bash
# Log level options: error, warn, info, verbose, debug, silly
N8N_LOG_LEVEL=info  # production default

# What each level includes:
# error   — only failures
# warn    — errors + potential problems
# info    — errors + warnings + execution starts/completions (recommended)
# verbose — info + detailed execution flow
# debug   — everything including internal state (very noisy, dev only)

# Log output format
N8N_LOG_OUTPUT=console  # stdout (preferred for Docker)
# N8N_LOG_OUTPUT=file   # writes to ~/.n8n/logs/ (not recommended in containers)
# N8N_LOG_OUTPUT=console,file  # both
```

### Log Format

n8n produces structured JSON logs when running in Docker:

```json
{
  "level": "info",
  "message": "Workflow execution finished",
  "workflowId": "42",
  "workflowName": "Daily Report Generator",
  "executionId": "1234",
  "finished": true,
  "executionTime": 1523,
  "timestamp": "2024-01-15T08:32:14.521Z"
}
```

---

## Docker Logging Driver Configuration

By default, Docker stores logs in JSON files on the host. These fill up disks. Configure properly:

```yaml
# In docker-compose.yml — add to each service
services:
  n8n:
    image: docker.n8n.io/n8nio/n8n:latest
    logging:
      driver: "json-file"
      options:
        max-size: "50m"
        max-file: "5"
        # Add labels for log routing
        labels: "service,environment"
    labels:
      - "service=n8n"
      - "environment=production"
```

```bash
# View logs for any container
docker logs n8n_app --tail 100 -f

# Follow multiple containers at once
docker compose logs -f --tail 50

# Get logs with timestamps
docker logs n8n_app --timestamps --since "2024-01-15T08:00:00"

# Filter logs (docker doesn't support grep natively — pipe it)
docker logs n8n_app 2>&1 | grep -i "error\|failed"

# Get logs in JSON format for structured parsing
docker logs n8n_app --log-driver=json-file 2>&1
```

---

## Loki + Grafana Stack with Docker Compose

```yaml
# docker-compose.logging.yml
# Run alongside your main compose:
# docker compose -f docker-compose.yml -f docker-compose.logging.yml up -d

version: '3.8'

services:
  loki:
    image: grafana/loki:2.9.0
    container_name: loki
    restart: unless-stopped
    command: -config.file=/etc/loki/loki.yml
    ports:
      - "3100:3100"
    volumes:
      - ./logging/loki/loki.yml:/etc/loki/loki.yml:ro
      - loki_data:/loki
    networks:
      - automation_net
    healthcheck:
      test: ["CMD-SHELL", "wget -qO- http://localhost:3100/ready || exit 1"]
      interval: 30s
      timeout: 10s
      retries: 5

  promtail:
    image: grafana/promtail:2.9.0
    container_name: promtail
    restart: unless-stopped
    command: -config.file=/etc/promtail/promtail.yml
    volumes:
      - ./logging/promtail/promtail.yml:/etc/promtail/promtail.yml:ro
      # Docker socket for container log discovery
      - /var/run/docker.sock:/var/run/docker.sock:ro
      # Docker logs directory
      - /var/lib/docker/containers:/var/lib/docker/containers:ro
    networks:
      - automation_net
    depends_on:
      - loki

  # Grafana is shared with the monitoring stack
  # If running separately, include it here:
  grafana:
    image: grafana/grafana:10.2.0
    container_name: grafana
    restart: unless-stopped
    environment:
      - GF_SECURITY_ADMIN_PASSWORD=${GRAFANA_PASSWORD}
      - GF_USERS_ALLOW_SIGN_UP=false
    volumes:
      - grafana_data:/var/lib/grafana
      - ./logging/grafana/provisioning:/etc/grafana/provisioning:ro
    ports:
      - "3000:3000"
    networks:
      - automation_net

volumes:
  loki_data:
  grafana_data:
```

---

## Loki Configuration

```yaml
# logging/loki/loki.yml
auth_enabled: false

server:
  http_listen_port: 3100
  grpc_listen_port: 9096
  log_level: warn

common:
  instance_addr: 127.0.0.1
  path_prefix: /loki
  storage:
    filesystem:
      chunks_directory: /loki/chunks
      rules_directory: /loki/rules
  replication_factor: 1
  ring:
    kvstore:
      store: inmemory

query_range:
  results_cache:
    cache:
      embedded_cache:
        enabled: true
        max_size_mb: 100

schema_config:
  configs:
    - from: 2020-10-24
      store: tsdb
      object_store: filesystem
      schema: v12
      index:
        prefix: index_
        period: 24h

ruler:
  alertmanager_url: http://alertmanager:9093

# Retention configuration
limits_config:
  retention_period: 744h  # 31 days

compactor:
  working_directory: /loki/compactor
  shared_store: filesystem
  compaction_interval: 10m
  retention_enabled: true
  retention_delete_delay: 2h
  retention_delete_worker_count: 150
```

---

## Promtail Configuration

```yaml
# logging/promtail/promtail.yml
server:
  http_listen_port: 9080
  grpc_listen_port: 0

positions:
  filename: /tmp/positions.yaml

clients:
  - url: http://loki:3100/loki/api/v1/push

scrape_configs:
  # Discover and scrape Docker container logs
  - job_name: docker
    docker_sd_configs:
      - host: unix:///var/run/docker.sock
        refresh_interval: 5s
    relabel_configs:
      # Use container name as job label
      - source_labels: ['__meta_docker_container_name']
        regex: '/(.*)'
        target_label: 'container'
      # Use Docker labels for filtering
      - source_labels: ['__meta_docker_container_label_service']
        target_label: 'service'
      - source_labels: ['__meta_docker_container_label_environment']
        target_label: 'environment'
      # Drop containers without service label
      - source_labels: ['service']
        regex: ''
        action: drop

    pipeline_stages:
      # Parse JSON logs
      - json:
          expressions:
            level: level
            message: message
            workflowId: workflowId
            executionId: executionId
            timestamp: timestamp

      # Map log level to Loki level label
      - labels:
          level:
          workflowId:

      # Use the log's own timestamp
      - timestamp:
          source: timestamp
          format: RFC3339Nano

      # Drop debug logs in production
      - drop:
          source: level
          expression: "debug"
```

---

## Grafana Data Source Provisioning

```yaml
# logging/grafana/provisioning/datasources/loki.yml
apiVersion: 1

datasources:
  - name: Loki
    type: loki
    access: proxy
    url: http://loki:3100
    isDefault: false
    jsonData:
      maxLines: 5000
      derivedFields:
        # Create a link from executionId in logs to n8n execution view
        - name: N8N Execution
          matcherRegex: '"executionId":"(\d+)"'
          url: 'https://automation.yourdomain.com/workflow/executions/{{ Value }}'
          datasourceUid: ''
```

---

## Querying Logs with LogQL

LogQL is Loki's query language — like PromQL but for logs.

```bash
# Basic log stream selection
{container="n8n_app"}

# Filter to errors only
{container="n8n_app"} |= "error"

# Filter by log level (structured logs)
{container="n8n_app"} | json | level="error"

# Get logs for a specific workflow
{container="n8n_app"} | json | workflowId="42"

# Get logs for a specific execution
{container="n8n_app"} | json | executionId="1234"

# Count errors per minute
sum(rate({container="n8n_app"} | json | level="error" [1m]))

# Show error messages with context
{container="n8n_app"} | json | level="error" | line_format "{{.message}}"

# Find slow executions (execution time > 5000ms)
{container="n8n_app"} | json | executionTime > 5000

# Search across all automation containers
{environment="production"} |= "WorkflowName"

# Get distinct workflow IDs that errored today
{container="n8n_app"} | json | level="error" | uniq by (workflowId)
```

---

## Audit Trail for Compliance

For SOC2, GDPR, and HIPAA, you need to know who did what and when:

```bash
# n8n audit log environment variables
N8N_AUDIT_ENABLED=true
N8N_AUDIT_INCLUDE_MESSAGE_ID=true

# Enable audit events
# n8n logs these events by default when audit is enabled:
# - User login/logout
# - Workflow created/modified/deleted/activated/deactivated
# - Credential created/modified/deleted
# - API key created/deleted
# - n8n settings changed
```

### Ship audit logs to S3 for long-term retention

```bash
#!/bin/bash
# scripts/archive-audit-logs.sh
# Run daily via cron

DATE=$(date -u +%Y-%m-%d)
CONTAINER="n8n_app"
S3_BUCKET="your-audit-log-bucket"
S3_PREFIX="n8n-audit/${DATE}"

# Extract audit-level logs from Docker log history
docker logs $CONTAINER --since "${DATE}T00:00:00Z" --until "${DATE}T23:59:59Z" 2>&1 \
  | grep '"level":"audit"\|"type":"audit"' \
  | gzip \
  > /tmp/audit-${DATE}.log.gz

# Upload to S3 with server-side encryption
aws s3 cp /tmp/audit-${DATE}.log.gz \
  s3://${S3_BUCKET}/${S3_PREFIX}/audit.log.gz \
  --sse aws:kms \
  --kms-key-id alias/audit-logs

# Verify upload
aws s3 ls s3://${S3_BUCKET}/${S3_PREFIX}/

# Clean up temp file
rm /tmp/audit-${DATE}.log.gz

echo "Audit logs archived for ${DATE}"
```

---

## Debugging Production Issues with Logs

### Finding a failed execution

```bash
# 1. Get the execution ID from the n8n UI or from the alert

# 2. Find all logs for that execution in Grafana (LogQL):
{container="n8n_app"} | json | executionId="1234" | line_format "{{.timestamp}} [{{.level}}] {{.message}}"

# 3. If you need to dig into the raw Docker logs:
docker logs n8n_app --since "2024-01-15T08:30:00" --until "2024-01-15T08:35:00" 2>&1 \
  | grep "1234"

# 4. Check what the worker was doing at the same time:
docker logs n8n_worker --since "2024-01-15T08:30:00" --until "2024-01-15T08:35:00" 2>&1
```

### Diagnosing workflow performance issues

```bash
# Find executions taking more than 30 seconds (LogQL)
{container="n8n_app"} | json | executionTime > 30000 | line_format "{{.workflowName}} took {{.executionTime}}ms"

# Count executions per workflow in the last hour
sum by (workflowName) (
  count_over_time(
    {container="n8n_app"} | json | workflowName != "" [1h]
  )
)

# Find workflows with the most errors today
sum by (workflowId) (
  count_over_time(
    {container="n8n_app"} | json | level="error" [24h]
  )
)
```

### Checking for external service failures

```bash
# Find all HTTP-related errors (network calls to external APIs)
{container="n8n_app"} |= "ECONNREFUSED\|ETIMEDOUT\|socket hang up\|getaddrinfo"

# Check for credential errors
{container="n8n_app"} | json | message =~ ".*unauthorized.*|.*forbidden.*|.*401.*|.*403.*"
```

---

## Log Retention Policies

| Log Type | Retention | Reason |
|----------|-----------|--------|
| Application logs (info+) | 30 days hot, 1 year cold | Debugging + compliance baseline |
| Error logs | 90 days hot, 3 years cold | Incident reconstruction |
| Audit logs | 7 years | SOC2, GDPR compliance |
| Debug logs | 7 days | Dev/staging only; too noisy and expensive |
| Access logs (nginx) | 30 days hot, 1 year cold | Security analysis |

```yaml
# Loki retention per label (requires enterprise or per-stream limits)
limits_config:
  per_stream_rate_limit: 10MB
  per_stream_rate_limit_burst: 30MB

# In loki.yml, adjust global retention
limits_config:
  retention_period: 720h  # 30 days (adjust per tier)
```

For tiered retention, archive older logs to S3 and use Loki's `retention_enabled` with S3-backed storage for cost efficiency:

```bash
# Archive logs older than 30 days to S3 Glacier
aws s3 sync s3://your-log-bucket/loki/ s3://your-archive-bucket/loki/ \
  --exclude "*" \
  --include "$(date -d '30 days ago' +%Y-%m-%d)*" \
  --storage-class GLACIER
```

---

## Common Mistakes

**1. Logging sensitive data**
Credentials, PII, or API keys can appear in workflow input/output data. Configure n8n's execution data storage settings to limit what's persisted, and ensure logs don't capture request/response bodies containing sensitive fields.

**2. Not sizing Loki storage correctly**
Loki ingests all container logs. 10 containers producing 1MB/hour each = 240MB/day = 7GB/month. Plan for this.

**3. Writing log files inside containers**
Containers are ephemeral. Always log to stdout/stderr (`N8N_LOG_OUTPUT=console`) and let Docker handle collection.

**4. No log level differentiation between environments**
Use `debug` or `verbose` in development, `info` in production. Running debug in production generates enormous log volume and buries real signals.

**5. Missing correlation IDs across services**
If n8n calls an internal API, include a correlation ID in the header so you can trace a single user action across multiple service logs.

---

## Best Practices

- Always use `N8N_LOG_OUTPUT=console` in Docker — stdout/stderr is the container contract
- Set `max-size` and `max-file` on Docker's json-file driver to prevent disk fill
- Index only high-cardinality labels you'll actually filter on (service, environment, level)
- Test your log queries before an incident — have a saved Grafana dashboard for common failure patterns
- Protect Loki and Grafana behind authentication — logs often contain sensitive information
- Use Loki's pipeline stages to parse and label structured logs at ingestion time
- Archive audit logs to immutable storage (S3 with Object Lock) for compliance evidence

---

## Further Reading

- [Grafana Loki documentation](https://grafana.com/docs/loki/latest/)
- [LogQL query language reference](https://grafana.com/docs/loki/latest/query/)
- [n8n logging configuration](https://docs.n8n.io/hosting/configuration/environment-variables/logs/)
- [Promtail configuration](https://grafana.com/docs/loki/latest/send-data/promtail/)
- [Docker logging drivers](https://docs.docker.com/config/containers/logging/configure/)
- [Structured logging best practices](https://www.honeycomb.io/blog/structured-logging)
