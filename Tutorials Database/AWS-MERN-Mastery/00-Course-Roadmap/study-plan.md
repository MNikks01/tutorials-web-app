# Study Plan: AWS-MERN-Mastery

> Choose the plan that fits your schedule. All plans reach the same destination.

---

## Plan A: Intensive (4 Weeks)
*Best for: Bootcamp graduates, developers between jobs, full-time learners*

| Week | Modules | Focus |
|------|---------|-------|
| Week 1 | 01, 02, 03, 04 | Foundations → Hosting → S3 → CDN |
| Week 2 | 05, 06, 07, 08 | Databases → Auth → Secrets → Networking |
| Week 3 | 09, 10, 11, 12 | Serverless → Containers → DevOps → Monitoring |
| Week 4 | 13, 14, 15 | Production Architectures → Real Projects → Review |

**Daily commitment:** 4-5 hours  
**Weekend sessions:** 6-8 hours each day

---

## Plan B: Moderate (8 Weeks)
*Best for: Working developers learning on evenings and weekends*

| Week | Modules | Focus |
|------|---------|-------|
| Week 1 | 01 | AWS Foundations (deep dive) |
| Week 2 | 02 | EC2 & Backend Deployment |
| Week 3 | 03, 04 | S3 + CloudFront |
| Week 4 | 05 | Databases |
| Week 5 | 06, 07 | Auth + Secrets |
| Week 6 | 08, 09 | Networking + Serverless |
| Week 7 | 10, 11, 12 | Containers + DevOps + Monitoring |
| Week 8 | 13, 14, 15 | Production Arch + Projects + Review |

**Daily commitment:** 2 hours weekdays  
**Weekend sessions:** 4-5 hours each day

---

## Plan C: Weekend Warrior (12 Weeks)
*Best for: Busy professionals, freelancers with limited time*

| Weeks | Modules |
|-------|---------|
| 1-2 | 01 — Foundations |
| 3-4 | 02 — EC2 |
| 5 | 03 — S3 |
| 6 | 04 — CloudFront |
| 7-8 | 05 — Databases |
| 9 | 06-07 — Auth + Secrets |
| 10 | 08 — Networking |
| 11 | 09-10 — Serverless + Containers |
| 12 | 11-15 — DevOps + Projects + Review |

**Commitment:** 6-8 hours per weekend

---

## Daily Study Session Template

```
┌─────────────────────────────────────────────────────────┐
│  DAILY SESSION (2-4 hours)                              │
├─────────────────────────────────────────────────────────┤
│  00:00 - 00:30  Read theory.md                          │
│  00:30 - 01:00  Study architecture-diagrams.md          │
│  01:00 - 01:45  Follow practical-guide.md (Console)     │
│  01:45 - 02:30  Run aws-cli-examples.md commands        │
│  02:30 - 03:15  Write nodejs-examples.md code           │
│  03:15 - 04:00  Complete exercises.md                   │
└─────────────────────────────────────────────────────────┘
```

---

## Weekly Review Checklist

At the end of each week, verify you can:

- [ ] Explain the concepts to someone else (rubber duck test)
- [ ] Complete the module exercises from memory
- [ ] Write the Terraform code without referencing notes
- [ ] Answer the interview questions confidently
- [ ] Build the project challenge independently

---

## Progress Tracking

Use this to track your progress:

| Module | Theory Read | Exercises Done | Project Built | Interview Q Reviewed |
|--------|-------------|----------------|---------------|---------------------|
| 01 Foundations | ☐ | ☐ | ☐ | ☐ |
| 02 EC2 | ☐ | ☐ | ☐ | ☐ |
| 03 S3 | ☐ | ☐ | ☐ | ☐ |
| 04 CloudFront | ☐ | ☐ | ☐ | ☐ |
| 05 Databases | ☐ | ☐ | ☐ | ☐ |
| 06 Cognito | ☐ | ☐ | ☐ | ☐ |
| 07 Secrets | ☐ | ☐ | ☐ | ☐ |
| 08 Networking | ☐ | ☐ | ☐ | ☐ |
| 09 Serverless | ☐ | ☐ | ☐ | ☐ |
| 10 Containers | ☐ | ☐ | ☐ | ☐ |
| 11 DevOps | ☐ | ☐ | ☐ | ☐ |
| 12 Monitoring | ☐ | ☐ | ☐ | ☐ |
| 13 Production Arch | ☐ | ☐ | ☐ | ☐ |
| 14 Real Projects | ☐ | ☐ | ☐ | ☐ |
| 15 Priority Guide | ☐ | — | — | ☐ |

---

## Cost Management During Learning

AWS has a free tier, but hands-on labs can cost money if you're not careful.

**Budget:** Set a monthly AWS budget alert at **$20/month**

```bash
# Create a budget alert via CLI
aws budgets create-budget \
  --account-id YOUR_ACCOUNT_ID \
  --budget '{
    "BudgetName": "MERNLearningBudget",
    "BudgetLimit": {"Amount": "20", "Unit": "USD"},
    "TimeUnit": "MONTHLY",
    "BudgetType": "COST"
  }' \
  --notifications-with-subscribers '[{
    "Notification": {
      "NotificationType": "ACTUAL",
      "ComparisonOperator": "GREATER_THAN",
      "Threshold": 80
    },
    "Subscribers": [{
      "SubscriptionType": "EMAIL",
      "Address": "your-email@example.com"
    }]
  }]'
```

**Cost-saving rules during learning:**
- Always stop/terminate EC2 instances when not in use
- Delete RDS instances after each exercise (snapshots are cheap)
- Use `t2.micro` or `t3.micro` (free tier eligible)
- Set S3 lifecycle rules to expire test files after 7 days
- Use `us-east-1` (cheapest region for most services)

---

## Tools You Need

### Required
- [ ] AWS Account (free tier) — https://aws.amazon.com/free
- [ ] AWS CLI v2 — https://docs.aws.amazon.com/cli/latest/userguide/install-cliv2.html
- [ ] Terraform — https://developer.hashicorp.com/terraform/downloads
- [ ] Node.js 18+ — https://nodejs.org
- [ ] Git — https://git-scm.com
- [ ] VS Code — https://code.visualstudio.com

### Recommended VS Code Extensions
- AWS Toolkit
- Terraform (HashiCorp)
- REST Client (for API testing)
- Docker
- GitLens

### AWS CLI Configuration
```bash
aws configure
# AWS Access Key ID: [Your Key]
# AWS Secret Access Key: [Your Secret]
# Default region name: us-east-1
# Default output format: json
```
