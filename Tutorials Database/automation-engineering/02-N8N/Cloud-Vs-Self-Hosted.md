# n8n — Cloud vs Self-Hosted

## Overview

This is one of the first decisions you make with n8n. Both options use the same core software, but the operational model is completely different.

## Comparison Matrix

| Factor | n8n Cloud | Self-Hosted |
|--------|-----------|-------------|
| **Setup time** | 2 minutes | 1-4 hours |
| **Infrastructure** | Managed by n8n | You manage everything |
| **Cost (starter)** | ~$24/mo | Server cost (~$10-50/mo) |
| **Execution limits** | Based on plan tier | Unlimited |
| **Data location** | n8n's servers (EU) | Your servers, your choice |
| **Updates** | Automatic | Manual (or CI/CD) |
| **SSL** | Automatic | You configure |
| **Backups** | Included | You configure |
| **Uptime SLA** | 99.9% (enterprise) | Depends on your setup |
| **Custom nodes** | Limited | Full access |
| **Queue mode** | Managed | You configure |
| **Community nodes** | Supported | Full access |
| **AI model access** | Via API keys | Can run local models too |
| **Compliance** | SOC2 (enterprise) | You control everything |

## When to Choose Cloud

- **Starting out** — focus on learning workflows, not infrastructure
- **Small team** — 1-5 people, no DevOps resource
- **Quick prototyping** — client demos, proof of concepts
- **Compliance requirements** — need SOC2 certification from n8n
- **Budget over $20/mo for automation** — simpler total cost

## When to Choose Self-Hosted

- **Data sovereignty** — data cannot leave your network (healthcare, finance, government)
- **High volume** — more than 10,000 executions/month makes self-hosted cheaper
- **Custom nodes needed** — you need to install community nodes or build your own
- **Local AI models** — running Ollama or other local LLMs alongside n8n
- **Enterprise integration** — SSO with your existing identity provider, VPC networking
- **Agency model** — deploying separate instances per client

## Cost Analysis

### Cloud Pricing (approximate, check n8n.io for current)
```
Starter:  ~$24/mo   (2,500 executions)
Pro:      ~$60/mo   (10,000 executions)
Enterprise: Custom  (unlimited + SLA + SSO)
```

### Self-Hosted Cost Estimate
```
Small (DigitalOcean/Hetzner):
  - 2 vCPU / 4GB RAM: ~$12-24/mo
  - PostgreSQL (managed): ~$15/mo
  - Total: ~$27-39/mo for UNLIMITED executions

Medium (AWS/GCP):
  - t3.medium EC2: ~$30/mo
  - RDS PostgreSQL: ~$30/mo
  - Redis (ElastiCache): ~$15/mo
  - Total: ~$75/mo with queue mode + workers

Enterprise (Kubernetes):
  - EKS cluster: ~$200-500/mo
  - Includes HA, auto-scaling, monitoring
```

**Break-even point:** ~5,000-10,000 executions/month. Below that, Cloud is simpler and similar cost. Above that, self-hosted wins on cost.

## Architecture Comparison

```
Cloud:                          Self-Hosted:
┌──────────────────┐           ┌──────────────────┐
│   n8n Cloud      │           │   Your Server    │
│                  │           │                  │
│ ┌──────────────┐ │           │ ┌──────────────┐ │
│ │ Your         │ │           │ │ n8n          │ │
│ │ Workflows    │ │           │ │ (Docker)     │ │
│ └──────────────┘ │           │ ├──────────────┤ │
│                  │           │ │ PostgreSQL   │ │
│ Managed by n8n:  │           │ ├──────────────┤ │
│ • Updates        │           │ │ Redis        │ │
│ • Backups        │           │ ├──────────────┤ │
│ • SSL            │           │ │ Reverse      │ │
│ • Scaling        │           │ │ Proxy (SSL)  │ │
│ • Monitoring     │           │ └──────────────┘ │
└──────────────────┘           │                  │
                               │ You manage:      │
                               │ • Updates        │
                               │ • Backups        │
                               │ • SSL            │
                               │ • Scaling        │
                               │ • Monitoring     │
                               └──────────────────┘
```

## Migration Path

**Cloud → Self-Hosted:**
1. Export all workflows as JSON
2. Export credentials (re-create on self-hosted — encrypted values don't transfer)
3. Set up self-hosted instance
4. Import workflows
5. Re-configure credentials
6. Update webhook URLs in external services

**Self-Hosted → Cloud:**
Same process in reverse. Credential recreation is the most tedious part.

## Best Practices

1. **Start with Cloud for learning**, migrate to self-hosted when you hit limits or need control.
2. **For agencies:** self-host on a VPS with Docker Compose. Deploy separate instances per client if data isolation is required.
3. **For enterprises:** self-host on Kubernetes with queue mode, PostgreSQL HA, and centralized monitoring.
4. **Always version-control your workflows** regardless of deployment method — export JSON to Git.

## Common Mistakes

1. **Self-hosting without backups** — one server crash loses everything
2. **Choosing Cloud for data-sensitive industries** — verify compliance requirements first
3. **Not accounting for DevOps time** — self-hosted is "free" but requires ongoing maintenance
4. **Using SQLite on self-hosted production** — always use PostgreSQL

## Further Reading

- [n8n Cloud Plans](https://n8n.io/pricing/)
- [Self-Hosting Guide](https://docs.n8n.io/hosting/)
- [n8n Scaling Documentation](https://docs.n8n.io/hosting/scaling/)
