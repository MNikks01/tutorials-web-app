# Module 11: DevOps & CI/CD — Cost Optimization

## GitHub Actions

GitHub provides free minutes for public repos (unlimited). For private repos:

| Runner | Cost | Minutes Free/month |
|--------|------|--------------------|
| ubuntu-latest (2 core) | $0.008/min | 2,000 |
| ubuntu-latest (4 core) | $0.016/min | — |
| macos-latest | $0.08/min | — |

**For MERN apps:** A typical pipeline (test + build + push + deploy) runs in 3-5 minutes. At 50 deploys/month: 250 minutes → well within free tier.

**Cost at scale (200 deploys/month, 5 min each):**
- 1,000 minutes − 2,000 free = 0 overage. Still free.

## AWS CodePipeline

| Service | Cost | Notes |
|---------|------|-------|
| CodePipeline | $1/pipeline/month | Free tier: 1 pipeline/month |
| CodeBuild | $0.005/build-minute (small) | 100 free build-minutes/month |
| S3 (artifacts) | $0.023/GB-month | Usually < $1/month |
| CodeArtifact | $0.05/GB stored | Optional |

**1 pipeline, 50 builds/month, 3 min each:** 150 min × $0.005 = **$0.75/month** + $1 pipeline = **$1.75/month**.

## Reducing CI Build Time = Reducing Cost

**npm caching:** 60-second install → 5-second cache restore. Saves ~$0.004/pipeline run.

**Docker layer caching:** 3-minute build → 20-second cached build. Saves ~$0.016/pipeline run.

**Parallel jobs:** Run frontend tests and backend tests in parallel instead of sequentially. Cut total pipeline time by 40%.

**Skip deploys for no-op changes:**
```yaml
- name: Check if backend changed
  id: changes
  uses: dorny/paths-filter@v3
  with:
    filters: |
      backend:
        - 'backend/**'

- name: Deploy backend
  if: steps.changes.outputs.backend == 'true'
  # ...
```

## ECR Storage Cost

Each pushed image is ~200-400MB. At $0.10/GB/month:
- 50 images × 300MB = 15GB = **$1.50/month**
- With lifecycle policy (keep 10): 3GB = **$0.30/month**

Add the lifecycle policy — it's one-time setup and saves cost indefinitely.

## Compute Savings Plans Impact on ECS

CI/CD itself doesn't benefit from Savings Plans. But your ECS Fargate deployment costs do. A 1-year Compute Savings Plan for Fargate gives ~20% discount. Set it up once your usage is predictable (3+ months of stable traffic).
