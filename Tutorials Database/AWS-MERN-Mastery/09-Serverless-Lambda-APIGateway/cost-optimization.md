# Module 09: Serverless Lambda & API Gateway — Cost Optimization

## Pricing

| Service | Price | Notes |
|---------|-------|-------|
| Lambda requests | $0.20/million | First 1M/month free |
| Lambda duration | $0.0000166667/GB-second | 400,000 GB-s free/month |
| API Gateway HTTP API | $1.00/million requests | First 1M/month free (12 months) |
| API Gateway REST API | $3.50/million requests | No free tier after 12 months |
| Provisioned Concurrency | $0.015/GB-hour | Per initialized environment |
| CloudWatch Logs | $0.50/GB ingested | $0.03/GB stored |

## Real Cost Example: MERN API at 100k Requests/Day

Monthly requests: 3,000,000

**Lambda:**
- Duration: avg 200ms, 512MB = 0.1 GB-s per request
- 3M × 0.1 GB-s = 300,000 GB-s/month
- Cost: (300,000 − 400,000 free) = 0 (under free tier)

**API Gateway HTTP API:**
- 3M requests/month − 1M free = 2M requests
- Cost: 2M × $1/1M = $2/month

**Total: ~$2/month** at 100k req/day. This is why serverless works for variable traffic.

## At 10M Requests/Day

Monthly: 300,000,000 requests

**Lambda:**
- Duration: 300M × 0.1 GB-s = 30,000,000 GB-s
- Cost: (30M − 0.4M) × $0.0000166667 = **$493/month**

**API Gateway:**
- 300M × $1/million = **$300/month**

**Total: ~$793/month.** At this scale, consider switching to EC2/ECS (a `c7g.2xlarge` costs ~$210/month and handles this traffic comfortably).

## Cost Reduction Tips

**1. Right-size memory.** Lower memory = lower GB-s cost, but longer duration. Use AWS Lambda Power Tuning to find the optimal point.

**2. Use HTTP API, not REST API.** $1/million vs $3.50/million = 3.5× savings.

**3. Reduce invocation count.** Cache at CloudFront for GET endpoints. Add `Cache-Control` headers to Lambda responses:
```javascript
return {
  statusCode: 200,
  headers: {
    'Cache-Control': 'public, max-age=60',  // CloudFront caches for 60s
  },
  body: JSON.stringify(users),
};
```

**4. Avoid Provisioned Concurrency unless necessary.** At $0.015/GB-hour, 5 environments × 512MB × 720 hours = $27/month. Only use if p99 latency from cold starts is a business problem.

**5. Optimize log volume.** CloudWatch Logs is $0.50/GB. Turn off verbose logging in production:
```javascript
const LOG_LEVEL = process.env.LOG_LEVEL || 'info';
if (LOG_LEVEL === 'debug') console.log('Verbose:', event);
```

## Lambda vs EC2/ECS Cost Crossover

| Traffic | Lambda Cost | EC2 (t3.medium) Cost | Winner |
|---------|------------|---------------------|--------|
| 0-10k req/day | ~$0 | $30/month | Lambda |
| 100k req/day | ~$2/month | $30/month | Lambda |
| 1M req/day | ~$40/month | $30/month | EC2 |
| 10M req/day | ~$800/month | $60/month (2 instances) | EC2 |

**Serverless wins for variable/low traffic. EC2/ECS wins for sustained high traffic.**
