# Module 06: Cognito — Cost Optimization

## Cognito Pricing (2024)

| Tier | Monthly Active Users | Price per MAU |
|------|---------------------|--------------|
| Free | First 50,000 MAU | $0.00 |
| Paid | 50,001 – 100,000 | $0.0055 |
| Paid | 100,001 – 1,000,000 | $0.0046 |
| Paid | 1,000,001+ | $0.0032 |

**Advanced Security Features (ASF):**
| Tier | MAU | Price |
|------|-----|-------|
| First 50K | 50,000 MAU | $0.050/MAU |
| Next 50K | 50,001–100,000 | $0.035/MAU |

**Cost estimate:**
```
10,000 MAU: FREE
50,000 MAU: FREE
100,000 MAU: (50K × $0 + 50K × $0.0055) = $275/month
500,000 MAU: (50K × $0 + 50K × $0.0055 + 400K × $0.0046) = $2,109/month

With Advanced Security (ENFORCED):
  100,000 MAU: $275 + (100K × $0.050) = $5,275/month
  → Disable ASF until needed (use AUDIT mode first)
```

## Minimize MAU Count

A Monthly Active User is counted when a user authenticates (signs in or refreshes tokens). Users who don't log in that month are not counted.

**Strategies:**
- Use short access token expiry (15min) but long refresh token (30 days) — fewer sign-ins per user
- Refresh tokens count as MAU only once per month regardless of how many refreshes
- Server-to-server auth (machine-to-machine): use IAM credentials instead of Cognito

## Use AUDIT Mode Before ENFORCED

Advanced Security (ENFORCED) is ~$0.05/MAU. AUDIT mode is free and monitors without blocking.

Start with AUDIT, review the CloudWatch metrics, enable ENFORCED only when you understand the risk patterns:

```hcl
user_pool_add_ons {
  advanced_security_mode = "AUDIT"  # Free monitoring, no blocking
}
```

## Prefer Cognito Over Building Your Own Auth

Despite the per-MAU cost, Cognito is almost always cheaper than building auth from scratch:

```
Custom auth system costs:
  Engineer time: 80-160 hours × $100/hr = $8,000-$16,000 (build)
  Maintenance: 20 hrs/month × $100/hr = $2,000/month
  Security audits: $5,000-$50,000/year
  Breach cost: $200+ per record (avg data breach)

Cognito at 100K MAU: $275/month = $3,300/year
  Includes: MFA, email verification, rate limiting, advanced security,
            compliance (SOC2, ISO), automatic scaling
```

## Token Expiry and MAU

Longer refresh tokens reduce MAU count (users need to log in less):

```
With 1-day refresh token:
  100K users × 20 login days/month = 100K MAU (most users log in > 1 day)

With 30-day refresh token:
  100K users × fewer logins = still ~100K MAU (each unique sign-in = 1 MAU)
  But users who don't log in at all = 0 MAU (saved)
```

## Free Tier Strategy for Early-Stage Apps

- 50,000 MAU completely free — suitable for most early-stage products
- Combine with MongoDB Atlas M0 (free) and DynamoDB on-demand
- Total auth + data cost for <50K users: ~$0-5/month
- Only pay once you hit 50K MAU (a good problem to have)
