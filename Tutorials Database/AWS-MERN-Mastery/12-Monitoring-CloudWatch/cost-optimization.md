# Module 12: Monitoring & CloudWatch — Cost Optimization

## CloudWatch Pricing

| Feature | Cost | Notes |
|---------|------|-------|
| Logs ingestion | $0.50/GB | Main cost for busy apps |
| Logs storage | $0.03/GB-month | Set retention policy! |
| Logs Insights query | $0.005/GB scanned | Queries scan log data |
| Custom metrics | $0.30/metric/month | First 10 free |
| Alarms | $0.10/alarm/month | First 10 free |
| Dashboard | $3/dashboard/month | First 3 free |
| SNS | $0.50/million notifications | Effectively free |

## Real Cost Example: MERN App at 100k req/day

**Logs ingestion:**
- Each log line: ~500 bytes
- 100k requests × 500B = 50MB/day = 1.5GB/month
- Cost: 1.5 × $0.50 = **$0.75/month**

At 1M req/day: 15GB/month = **$7.50/month**.

**Storage (with 30-day retention):**
- 1.5GB × $0.03 = **$0.045/month** (negligible)

**Custom metrics:** 5 metrics = free tier. **$0.**

**Total monitoring cost: ~$1/month for most MERN apps.**

## Reducing Log Volume

**1. Set log retention:**
```hcl
retention_in_days = 30  # Don't store indefinitely
```

**2. Sample request logs:**
```javascript
// Log 100% of errors, 10% of 2xx
if (res.statusCode >= 400 || Math.random() < 0.1) {
  logger.info('request', { ... });
}
```

**3. Filter at the log group level:** Don't log static asset requests:
```javascript
if (req.path.match(/\.(js|css|png|ico|woff2)$/)) return next();
// Don't log these — CloudFront serves them, not Express
```

**4. Use EMF instead of PutMetricData:** Embed metrics in log lines. No separate metric API charges.

## Avoiding Logs Insights Cost

Insights queries cost $0.005/GB scanned. A 10GB log group × complex query = $0.05/query. At 100 queries/day that's $5/day = $150/month.

**Mitigation:**
- Set short time ranges for development queries (last 1 hour, not last 30 days)
- Use log metric filters for recurring queries → CloudWatch metrics (no per-query cost)
- Filter log groups to only the relevant one

## Alarm Cost

$0.10/alarm/month. 20 alarms = $2/month. Not a concern. Create as many as needed.

## vs Third-Party Solutions

| Solution | Cost | Pros |
|----------|------|------|
| CloudWatch | ~$1-10/month | Integrated, no setup |
| Datadog | $15-23/host/month | Better UX, APM |
| New Relic | $99+/month | Full observability |
| Grafana + Prometheus | $0 (self-hosted) | Flexible, complex setup |
| Better Stack (Logtail) | $0-25/month | Great log search |

For MERN apps on AWS: CloudWatch is usually sufficient and dramatically cheaper. Add Datadog or New Relic only when you need distributed tracing across many services.
