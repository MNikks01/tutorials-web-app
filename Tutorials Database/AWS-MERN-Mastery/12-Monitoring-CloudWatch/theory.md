# Module 12: Monitoring & CloudWatch — Theory

## Why Monitoring Matters

Without monitoring:
- Users report bugs before you know they exist
- Latency degrades silently — DB connection pool fills up, nobody notices
- Cost spikes go undetected for weeks
- You're flying blind in production

With monitoring:
- Alert fires → you fix issue before most users notice
- Dashboards show you *exactly* what changed and when

---

## CloudWatch Core Components

| Component | What it does | MERN use case |
|-----------|-------------|---------------|
| **Metrics** | Numeric time-series data | CPU, memory, request count, latency |
| **Alarms** | Trigger actions when metric crosses threshold | Alert when error rate > 1% |
| **Logs** | Store and query log data | Node.js app logs, access logs |
| **Log Insights** | Query language for logs | Find all 500 errors in last 1hr |
| **Dashboards** | Visualize metrics + logs | System health at a glance |
| **Container Insights** | ECS/EKS metrics (CPU, memory per task) | Per-container monitoring |

---

## Metrics That Matter for MERN

### Application Metrics (custom — your Node.js code)
```
api.request.count          # Requests per minute
api.request.duration       # P50/P95/P99 latency
api.error.rate             # % of 5xx responses
api.db.query.duration      # Slow query tracking
api.auth.failures          # Failed login attempts
```

### Infrastructure Metrics (automatic from AWS)
```
AWS/EC2:
  CPUUtilization            # EC2 CPU %
  NetworkIn/Out             # Bandwidth

AWS/ECS:
  CPUUtilization            # Per-task CPU
  MemoryUtilization         # Per-task memory

AWS/RDS:
  DatabaseConnections       # Connection pool usage
  ReadLatency / WriteLatency
  FreeStorageSpace

AWS/ApplicationELB:
  RequestCount
  HTTPCode_ELB_5XX_Count    # ALB-level 5xx
  TargetResponseTime        # P95 latency

AWS/DynamoDB:
  ConsumedReadCapacityUnits
  ThrottledRequests         # Critical — means you're over capacity
```

---

## Alarm Strategy

Don't alarm on everything — alarm on what matters:

```
CRITICAL (page someone):
  - Error rate > 5% for 5 minutes
  - P99 latency > 5 seconds
  - ECS service has 0 running tasks
  - DB has 0 free connections

WARNING (Slack notification):
  - Error rate > 1% for 10 minutes
  - P95 latency > 2 seconds
  - CPU > 80% for 15 minutes
  - DynamoDB throttled requests > 0

INFO (dashboard only):
  - Unusual traffic patterns
  - Cost anomaly detected
```

---

## CloudWatch Logs for Node.js

Two approaches to structured logging:

**1. Winston + CloudWatch (EC2/ECS):**
```javascript
// Structured JSON logs — easier to query in Log Insights
logger.info({
  message: 'Request processed',
  method: 'POST',
  path: '/api/users',
  duration: 45,
  userId: 'usr_123',
  statusCode: 201
});
```

**2. Console.log (Lambda/ECS):**
Lambda and ECS automatically send stdout/stderr to CloudWatch Logs. Just `console.log(JSON.stringify({...}))`.

---

## CloudWatch Log Insights Queries

```
# Find all 5xx errors in last 1 hour
fields @timestamp, @message, statusCode, path, userId
| filter statusCode >= 500
| sort @timestamp desc
| limit 50

# P95 latency by endpoint
fields @timestamp, duration, path
| filter ispresent(duration)
| stats percentile(duration, 95) as p95, count() as requests by path
| sort p95 desc

# Failed logins (potential brute force)
fields @timestamp, ip, email
| filter message = 'Login failed'
| stats count() as attempts by ip, email
| filter attempts > 10
| sort attempts desc

# Slow DB queries
fields @timestamp, query, duration
| filter duration > 1000
| sort duration desc
| limit 20
```

---

## CloudWatch Dashboard Layout for MERN

```
┌─────────────────────────────────────────────────────────────────┐
│              TaskFlow Production Dashboard                       │
├──────────────┬──────────────┬──────────────┬───────────────────┤
│ Requests/min │ Error Rate % │   P95 (ms)   │ Active Users      │
│    [graph]   │   [gauge]    │   [gauge]    │    [number]       │
├──────────────┴──────────────┴──────────────┴───────────────────┤
│          API Latency over time (P50, P95, P99)                  │
│                        [line chart]                              │
├──────────────────────────────┬──────────────────────────────────┤
│   ECS CPU & Memory           │   DB Connections & Latency       │
│      [line chart]            │         [line chart]             │
├──────────────────────────────┴──────────────────────────────────┤
│              Recent Error Logs (live tail)                       │
│                    [log widget]                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## AWS X-Ray Distributed Tracing

X-Ray traces a request through your entire system: API Gateway → Lambda/ECS → DynamoDB → S3.

You see exactly where time is spent:
```
Total: 320ms
  ├── API Gateway: 2ms
  ├── Lambda cold start: 180ms  ← problem!
  ├── MongoDB query: 95ms
  └── S3 presign: 43ms
```

Essential for finding:
- Cold start impact
- N+1 query problems (MongoDB queries appearing 100 times per request)
- Downstream service timeouts
