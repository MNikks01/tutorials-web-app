# Module 12: Monitoring & CloudWatch — Production Best Practices

## Observability Checklist

- [ ] Structured JSON logging (not plain text — enables Insights queries)
- [ ] Log retention policy set (30 days for most logs)
- [ ] Request ID in every log line (correlate frontend → backend → DB)
- [ ] Error logs include stack trace, user ID, and request context
- [ ] CloudWatch alarms for: CPU, memory, 5xx errors, response time
- [ ] SNS topic with verified email subscription
- [ ] Dashboard with key metrics
- [ ] Log metric filter for application errors
- [ ] React ErrorBoundary wired up with backend reporting
- [ ] `/api/health` returns 503 on DB disconnect (not 200)

## What to Alert On

**Alert immediately (P1):**
- 5xx error rate > 5/minute (service broken)
- Health check failing (ALB target unhealthy)
- ECS service running count < desired count

**Alert within 30 minutes (P2):**
- CPU > 80% for 5 minutes (needs scale-out)
- P99 latency > 5s
- Application error count spike

**Alert daily digest (P3):**
- Unusual traffic patterns
- Cost anomaly (AWS Cost Anomaly Detection)

## Alarm Noise Reduction

Set `treat_missing_data = "notBreaching"` for request-based metrics (5xx count). When there's no traffic, missing data points shouldn't trigger alarms.

Use `evaluation_periods = 3` (not 1) for CPU/memory — transient spikes are normal. Alarm only on sustained elevation.

Use `ok_actions` to send notification when alarm recovers. Knowing it recovered is as important as knowing it fired.

## Log Sampling in High-Traffic Environments

At 1,000 req/s, logging every request sends 86M log events/day. At $0.50/GB, this gets expensive:

```javascript
// Log 100% of errors, 5xx, slow requests; sample 10% of success requests
function shouldLog(statusCode, duration) {
  if (statusCode >= 400) return true;
  if (duration > 1000) return true;
  return Math.random() < 0.1;  // 10% sample of normal requests
}

res.on('finish', () => {
  if (shouldLog(res.statusCode, Date.now() - start)) {
    logger.info('HTTP request', { ... });
  }
});
```

## CloudWatch Embedded Metrics (EMF) — Avoid Custom Metric Cost

CloudWatch custom metrics cost $0.30/metric/month each. At 10 metrics, that's $3/month. Use CloudWatch Embedded Metrics Format instead — embed metrics in log lines, CloudWatch extracts them at no additional charge.

```javascript
// Using @aws-lambda-powertools/metrics (or manual EMF)
// EMF format: special JSON structure CloudWatch recognizes
const emfEntry = {
  _aws: {
    Timestamp: Date.now(),
    CloudWatchMetrics: [{
      Namespace: 'MERN/Application',
      Dimensions: [['Environment']],
      Metrics: [
        { Name: 'ApiLatency', Unit: 'Milliseconds' },
        { Name: 'RequestCount', Unit: 'Count' },
      ],
    }],
  },
  Environment: process.env.NODE_ENV,
  ApiLatency: responseTime,
  RequestCount: 1,
};

process.stdout.write(JSON.stringify(emfEntry) + '\n');
// CloudWatch automatically extracts ApiLatency and RequestCount as metrics
```

## X-Ray Distributed Tracing

For advanced latency debugging:

```javascript
import AWSXRay from 'aws-xray-sdk-core';
import http from 'http';

// Instrument outbound HTTP calls
AWSXRay.captureHTTPsGlobal(http);

// Instrument MongoDB
// Use aws-xray-sdk-mysql for SQL, or manual segments for MongoDB

// In Express:
app.use(AWSXRay.express.openSegment('mern-api'));
app.use(router);
app.use(AWSXRay.express.closeSegment());
```

X-Ray shows you: API Gateway → Lambda/ECS → MongoDB latency breakdown, with flame graphs. Enable in ECS task definition: `"enableExecuteCommand": true` and add X-Ray sidecar container.
