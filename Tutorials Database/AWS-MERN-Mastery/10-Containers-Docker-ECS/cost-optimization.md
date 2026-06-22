# Module 10: Containers, Docker & ECS — Cost Optimization

## Fargate Pricing

| Resource | Price | Notes |
|----------|-------|-------|
| vCPU | $0.04048/vCPU-hour | 0.25, 0.5, 1, 2, 4, 8, 16 vCPU |
| Memory | $0.004445/GB-hour | 0.5GB–120GB |
| Fargate Spot vCPU | ~$0.012/vCPU-hour | 70% discount, interruptible |
| Fargate Spot Memory | ~$0.0013/GB-hour | Same interruption risk |
| ECR Storage | $0.10/GB-month | — |
| Data Transfer | $0.09/GB out | First 100GB free |

## Cost Example: 2 Tasks (0.5 vCPU, 1GB each), 24/7

Monthly:
- vCPU: 2 tasks × 0.5 vCPU × 720 hours × $0.04048 = **$29.15**
- Memory: 2 tasks × 1 GB × 720 hours × $0.004445 = **$6.40**
- **Total: ~$35.55/month**

Compare to t3.small EC2: ~$15/month. Fargate costs more but eliminates patching, AMI management, and capacity planning.

## Fargate Spot Savings

Same workload with Spot for non-critical tasks:
- vCPU: $0.012/vCPU-hour → **$8.64**
- Memory: $0.0013/GB-hour → **$1.87**
- **Total: ~$10.51/month (70% savings)**

Use Spot for: workers, batch jobs, non-critical services. Use on-demand for: web-facing APIs (Spot can be interrupted mid-request).

## Right-Sizing Memory

ECS Fargate bills for the memory you allocate in the task definition, not what you actually use. Don't over-allocate.

Check actual memory usage:
```bash
# CloudWatch Metrics → ECS → MemoryUtilization
# Or CloudWatch Insights:
aws logs insights query \
  --log-group-name /ecs/mern-api \
  --query-string 'stats max(@memoryUsed) by bin(5min)' \
  --start-time $(date -v-1d +%s) \
  --end-time $(date +%s)
```

If your 1GB task uses only 200MB: drop to 512MB → saves $3.20/task/month.

## ECR Cost Control

ECR charges $0.10/GB/month for image storage. A typical Node.js image is 200-400MB.

10 image versions × 300MB = 3GB = $0.30/month (minimal). But without lifecycle policies, you accumulate hundreds of images over time.

Add lifecycle policy to keep only the last 10 images (see `production-best-practices.md`).

## Cost Comparison: Lambda vs ECS Fargate vs EC2

| Workload | Lambda | ECS Fargate | EC2 t3.medium |
|----------|--------|-------------|----------------|
| 10k req/day | ~$0 | $35/month | $35/month |
| 100k req/day | ~$2/month | $35/month | $35/month |
| 1M req/day | ~$40/month | $35-70/month | $35/month |
| 10M req/day | ~$800/month | $140/month | $70/month (2×) |

ECS Fargate is cost-predictable. Lambda has linear cost growth. EC2 has fixed cost but requires management overhead.

## Savings Plans

AWS Compute Savings Plans apply to Fargate: commit to $X/hour of compute for 1 or 3 years, get up to 52% discount.

For a stable production workload running 24/7, a 1-year Savings Plan pays back in ~6 months.
