# Module 12: Monitoring & CloudWatch — Exercises

## Exercise 1: Add Structured Logging

Implement the structured logger from `nodejs-examples.md` in your Express app:
1. Replace all `console.log` calls with `logger.info/warn/error`
2. Add the `requestLogger` middleware to log every HTTP request
3. Run your app locally and verify logs are valid JSON (pipe to `jq`)

```bash
node src/server.js 2>&1 | jq '.'
# Should output: {"level":"INFO","message":"HTTP request","path":"/api/health",...}
```

---

## Exercise 2: CloudWatch Logs Insights Queries

With your app deployed to ECS:
1. Go to CloudWatch → Logs Insights → select `/ecs/mern-api`
2. Run the "errors" query from `nodejs-examples.md`
3. Run the "requestsByPath" query — identify your 3 most-called endpoints
4. Run the "slowRequests" query (> 1000ms) — are there any?
5. Save a query you'll use regularly

---

## Exercise 3: Set Up Alarms

Create these 3 alarms:
1. **ECS CPU > 80%** for 3 consecutive minutes → SNS email
2. **ALB 5xx errors > 5** in 1 minute → SNS email
3. **ALB Target Response Time p99 > 5s** in 3 minutes → SNS email

Test the alarms:
```bash
# Force an alarm state for testing
aws cloudwatch set-alarm-state \
  --alarm-name mern-alb-5xx \
  --state-value ALARM \
  --state-reason "Testing alert routing"
```

Verify you receive an email. Then set back to OK.

---

## Exercise 4: Custom Business Metrics

Add custom metric tracking to your MERN API:
1. Track `UserRegistrations` count (metric fires when POST /users succeeds)
2. Track `ApiLatency` in milliseconds for each request (use response time middleware)
3. Push to CloudWatch using the buffered `recordMetric` from `nodejs-examples.md`
4. Create a CloudWatch Alarm: `UserRegistrations` drops to 0 for 1 hour (potential issue)

---

## Exercise 5: Create a Dashboard

Create a CloudWatch dashboard with:
- ECS CPU and Memory utilization
- ALB request rate and 5xx count
- Your custom `UserRegistrations` metric
- A Logs Insights widget showing recent errors

---

## Exercise 6: Add React Error Boundary

1. Implement `ErrorBoundary` from `nodejs-examples.md` in your React app
2. Wrap your app root with it
3. Add the frontend error reporting endpoint (`POST /api/errors/frontend`) to your Express app
4. Test: in development, throw an error from a component:
   ```jsx
   throw new Error('Test error boundary');
   ```
5. Verify the error appears in CloudWatch Logs

---

## Exercise 7: Log Metric Filter

Create a CloudWatch Metric Filter that turns ERROR logs into a CloudWatch metric:
```bash
aws logs put-metric-filter \
  --log-group-name /ecs/mern-api \
  --filter-name error-count \
  --filter-pattern '{ $.level = "ERROR" }' \
  --metric-transformations \
    metricName=ErrorCount,\
    metricNamespace=MERN/Logs,\
    metricValue=1,\
    defaultValue=0
```

Then create an alarm on `MERN/Logs/ErrorCount > 10/minute`.
