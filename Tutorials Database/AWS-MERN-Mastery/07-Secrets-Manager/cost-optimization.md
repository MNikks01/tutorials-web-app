# Module 07: Secrets Manager — Cost Optimization

## Pricing

| Item | Cost |
|------|------|
| Secret storage | $0.40/secret/month |
| API calls | $0.05 per 10,000 calls |
| Automatic rotation | Included (but Lambda execution cost applies) |
| Cross-region replication | $0.40/replica/month |

## Cost Calculation

```
10 secrets × $0.40 = $4.00/month base cost

API call cost (without caching):
  100 req/s × 86,400 × 30 = 259M calls/month
  259M / 10,000 × $0.05 = $1,296/month

API call cost (with 1hr cache, 10 secrets):
  10 secrets × 24 refreshes/day × 30 days = 7,200 calls/month
  7,200 / 10,000 × $0.05 = $0.04/month

Total with caching: $4.04/month (not $1,300)
```

## SSM vs Secrets Manager Cost Decision

```
Secret type                │ Use                    │ Monthly cost
───────────────────────────┼────────────────────────┼──────────────
DB passwords               │ Secrets Manager        │ $0.40/secret
API keys (external)        │ Secrets Manager        │ $0.40/secret
JWT signing secret         │ Secrets Manager        │ $0.40/secret
Feature flags              │ SSM Standard (free)    │ $0.00
App config (non-sensitive) │ SSM Standard (free)    │ $0.00
Encrypted config           │ SSM SecureString       │ $0.05/param
Stripe publishable key     │ .env (public)          │ $0.00

Example app: 5 Secrets Manager + 20 SSM Standard + 5 SSM SecureString
  = 5 × $0.40 + 0 + 5 × $0.05 = $2.25/month
```

## Avoid Unnecessary Secrets

Don't create a Secrets Manager secret for every config value:
```
❌ Too many secrets:
  mern-app/prod/feature-dark-mode  ($0.40/month)
  mern-app/prod/max-upload-mb      ($0.40/month)
  mern-app/prod/support-email      ($0.40/month)

✅ Consolidate non-sensitive config:
  mern-app/prod/app-config → one secret, JSON with all non-sensitive values ($0.40)
  OR use SSM Parameter Store for free
```
