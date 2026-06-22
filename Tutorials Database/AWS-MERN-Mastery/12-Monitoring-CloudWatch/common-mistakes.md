# Module 12: Monitoring & CloudWatch — Common Mistakes

## 1. Using console.log With Unstructured Text

**Mistake:**
```javascript
console.log('User created: ' + userId + ' by ' + req.user.sub);
console.log('Error:', err.message);
```

**Problem:** Cannot be queried in CloudWatch Insights. Can't filter by userId, error type, or request ID. Impossible to build metrics from.

**Fix:**
```javascript
logger.info('User created', { userId, createdBy: req.user.sub });
logger.error('DB operation failed', { error: err.message, stack: err.stack, userId });
```

Now queryable: `filter userId = "abc123"` or `filter ispresent(stack)`.

---

## 2. No Log Retention Policy

**Mistake:** Create a log group and never set a retention policy.

**Problem:** CloudWatch charges $0.03/GB/month for stored logs. Without a policy, logs accumulate forever. A busy app can accumulate GBs quickly.

**Fix:**
```bash
aws logs put-retention-policy \
  --log-group-name /ecs/mern-api \
  --retention-in-days 30
```

Add this to Terraform for every log group:
```hcl
resource "aws_cloudwatch_log_group" "api" {
  name              = "/ecs/mern-api"
  retention_in_days = 30  # Never omit this
}
```

---

## 3. Health Check Returns 200 Even When DB Is Down

**Mistake:**
```javascript
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });  // Always 200
});
```

**Problem:** Route 53, ALB, and CloudWatch health checks think the service is healthy even when MongoDB is disconnected. Users get errors on every real request, but the health check passes.

**Fix:**
```javascript
app.get('/api/health', async (req, res) => {
  const mongoOk = mongoose.connection.readyState === 1;
  res.status(mongoOk ? 200 : 503).json({
    status: mongoOk ? 'healthy' : 'degraded',
    mongodb: mongoOk ? 'connected' : 'disconnected',
  });
});
```

---

## 4. Not Setting `treat_missing_data`

**Mistake:** Alarm on 5xx request count, with `treat_missing_data` defaulting to `missing`. At 3am when there's no traffic, CloudWatch has no data points. It considers this "insufficient data" → alarm state unclear → potential false positive.

**Fix for request metrics:**
```bash
--treat-missing-data notBreaching
```

**Fix for heartbeat metrics (must always exist):**
```bash
--treat-missing-data breaching  # Missing data = alarm
```

---

## 5. Alarm `evaluation_periods: 1` for CPU

**Mistake:** CPU alarm fires after 1 minute of > 80% CPU. Node.js GC pauses and momentary traffic spikes routinely cause 1-minute CPU spikes.

**Result:** Alert fatigue — team ignores alerts because they're usually transient.

**Fix:** Use `evaluation_periods: 3` — only alert if CPU is sustained above threshold for 3 consecutive minutes.

---

## 6. Not Correlating Logs with Request ID

**Mistake:** Error logs contain the error but no identifier linking them to a specific request or user. Debugging requires grep through thousands of log lines.

**Fix:** Generate a unique `requestId` in middleware and attach it to every log for that request:

```javascript
app.use((req, res, next) => {
  req.requestId = randomUUID();
  // All subsequent logs in this request include requestId
  next();
});

logger.error('Payment failed', {
  requestId: req.requestId,   // ← correlates all logs for this request
  userId: req.user?.sub,
  amount: req.body.amount,
  error: err.message,
});
```

CloudWatch query: `filter requestId = "abc-123-def"` → shows exactly what happened for that request.

---

## 7. Sending Metrics on Every Request (Not Batched)

**Mistake:**
```javascript
// Called on every HTTP request
await cloudwatch.send(new PutMetricDataCommand({ ... }));
```

**Problem:** PutMetricData has a limit of 1,000 calls/second. At high traffic, your metric publishing becomes a bottleneck. Each call adds latency to the request.

**Fix:** Buffer metrics and flush periodically (see `nodejs-examples.md` buffered publisher). Or use EMF (Embedded Metrics Format) — write to stdout, no API call needed.
