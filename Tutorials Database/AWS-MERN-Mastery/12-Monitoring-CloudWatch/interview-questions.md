# Module 12: Monitoring & CloudWatch — Interview Questions

## Beginner

**Q1: What's the difference between CloudWatch Metrics, Logs, and Alarms?**

- **Metrics** — numeric time-series data (CPU = 45%, requests = 1200/min). Stored for up to 15 months.
- **Logs** — raw text/JSON records from your application or AWS services. Stored in log groups.
- **Alarms** — watch a metric and trigger actions (SNS email, Auto Scaling) when it crosses a threshold.

Think: Metrics tell you *what's happening*, Logs tell you *why*, Alarms tell you *when to act*.

**Q2: What is a CloudWatch Log Group vs Log Stream?**

- **Log Group** — logical container for related logs, e.g., `/ecs/mern-api`. Has retention settings.
- **Log Stream** — a sequence of events from a single source, e.g., one ECS task or one Lambda invocation. Multiple streams exist within a group.

**Q3: Why use structured JSON logging instead of plain text?**

CloudWatch Log Insights can query JSON fields directly:
```
# With JSON logs:
fields @timestamp, statusCode, duration, userId
| filter statusCode = 500
| stats avg(duration) by userId

# With plain text: can only grep with regex — much less powerful
```

---

## Intermediate

**Q4: Your API is slow but CPU looks normal. How do you investigate?**

CPU-normal + slow = not compute-bound. Likely causes: DB queries, downstream API calls, connection pool exhaustion.

Investigation approach:
```bash
# 1. Check RDS latency metrics in CloudWatch
# AWS/RDS → ReadLatency / WriteLatency

# 2. Check DB connection count approaching limit
# AWS/RDS → DatabaseConnections

# 3. Query logs for slow operations
aws logs start-query \
  --log-group-name /ecs/mern-api \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, duration, path | filter duration > 1000 | sort duration desc | limit 20'

# 4. Check X-Ray traces — shows exactly where time is spent per request
```

**Q5: What is a CloudWatch Log Metric Filter and when would you use it?**

It extracts a numeric metric from log data. Use case: your JSON logs contain `"statusCode": 500`. You create a metric filter that increments an `ErrorCount` metric by 1 each time a log matches `{ $.statusCode >= 500 }`. Then alarm on that metric.

Why not just alarm on logs directly? Alarms work on metrics, not raw logs. Metric filters bridge the gap. Also useful when a custom SDK metric from your Node.js code isn't worth the extra CloudWatch PutMetricData API calls for every request — instead, log it and let the filter aggregate.

**Q6: How do you debug a memory leak in an ECS task?**

```bash
# 1. Check ECS memory utilization trend (rising over time = leak)
# AWS/ECS → MemoryUtilization for the service — should be stable, not trending up

# 2. If rising: check process memory in logs
# Add to your /health endpoint:
# process.memoryUsage().heapUsed → log every minute

# 3. CloudWatch Log Insights query:
aws logs start-query \
  --query-string 'fields @timestamp, heapUsed | filter ispresent(heapUsed) | stats max(heapUsed) by bin(5m)'

# 4. Short-term fix: set ECS task memory limit → ECS kills and restarts leaking tasks
# Long-term: identify leak with clinic.js or node --inspect

# 5. Add alarm: if MemoryUtilization > 85% for 3 consecutive 5-min periods → alert
```

---

## Advanced

**Q7: How would you implement distributed tracing across your MERN stack?**

X-Ray traces a single user request across all services:

```javascript
// Node.js — instrument with AWS X-Ray SDK
const AWSXRay = require('aws-xray-sdk-core');
const AWS = AWSXRay.captureAWS(require('aws-sdk'));

// Auto-instruments: HTTP calls, AWS SDK calls
// Creates subsegments for each DB query, S3 call, etc.

app.use(AWSXRay.express.openSegment('mern-api'));
// ... routes ...
app.use(AWSXRay.express.closeSegment());
```

In ECS task definition: `"tracing": {"mode": "Active"}` — X-Ray daemon sidecar collects and sends traces.

X-Ray Service Map shows: `Browser → ALB → ECS (mern-api) → MongoDB → S3` with latency on each arrow. You can click any segment to see the trace timeline.

**Q8: What is a Composite Alarm and when is it useful?**

A composite alarm evaluates the state of other alarms using boolean logic (`AND`/`OR`/`NOT`). 

Use case: you want to page someone only when BOTH error rate is high AND latency is high (not just one — might be a noisy alarm):

```hcl
resource "aws_cloudwatch_composite_alarm" "critical" {
  alarm_name = "mern-critical"
  alarm_rule = "ALARM(${aws_cloudwatch_metric_alarm.high_error_rate.alarm_name}) AND ALARM(${aws_cloudwatch_metric_alarm.alb_latency_high.alarm_name})"

  alarm_actions = [aws_sns_topic.pagerduty.arn]  # Page on-call
}
```

Also reduces alarm noise — one meaningful page instead of five simultaneous alerts.

**Q9: How would you set up a CloudWatch Log Insights query to detect a potential DDoS or brute-force attack?**

```
# Brute force login detection — many attempts from same IP
fields @timestamp, ip, email, message
| filter message = "Login failed"
| stats count() as attempts, count_distinct(email) as targetedAccounts by ip
| filter attempts > 50
| sort attempts desc

# Abnormal request volume from single IP (potential DDoS)
fields @timestamp, ip
| stats count() as requestCount by ip, bin(1m)
| filter requestCount > 500
| sort requestCount desc

# Path scanning (attacker probing endpoints)
fields @timestamp, ip, path, statusCode
| filter statusCode = 404
| stats count() as notFound, count_distinct(path) as pathsProbed by ip
| filter pathsProbed > 20
| sort pathsProbed desc
```

Set these as scheduled queries or create a Lambda that runs them hourly and alerts if results found.
