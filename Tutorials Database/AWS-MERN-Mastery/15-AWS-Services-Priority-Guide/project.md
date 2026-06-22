# Module 15 — AWS Services Priority Guide: Capstone Project

## Project: Personal AWS Mastery Assessment

This final project is a comprehensive self-assessment across the entire course. Unlike earlier projects, there is no single app to build — instead, you'll demonstrate mastery across 6 domains by completing a series of tasks and producing deliverables.

---

## Domain 1: Architecture Design (Week 1)

### Task

You receive this client brief:

> "We're a 3-person startup building a marketplace for freelance designers. Designers upload portfolio items (images, PDFs). Clients browse and contact designers. MVP launch in 8 weeks. We expect 500 signups in month 1, growing to 5,000 by month 6. Budget: $100/month max for first 3 months."

**Deliverables:**

1. Architecture diagram (can be ASCII, draw.io, or any tool) showing every AWS service you'd use and why.
2. A service selection table:

| Component | AWS Service | Alternative Considered | Why This One |
|---|---|---|---|
| Frontend hosting | ? | ? | ? |
| API | ? | ? | ? |
| Database | ? | ? | ? |
| File storage | ? | ? | ? |
| Auth | ? | ? | ? |
| ... | | | |

3. A migration plan: "When we hit 2,000 users, we upgrade X to Y because Z."
4. Cost estimate for month 1 (< $100?) and month 6 (after upgrades).

---

## Domain 2: Infrastructure as Code (Week 1–2)

### Task

Write Terraform code that deploys the startup architecture from Domain 1.

**Minimum requirements:**

- Remote state (S3 backend + DynamoDB lock)
- All resources tagged (`Environment`, `App`, `ManagedBy = "terraform"`)
- `deletion_protection = true` on RDS
- `lifecycle { ignore_changes = [secret_string] }` on Secrets Manager version
- `lifecycle { prevent_destroy = true }` on RDS and S3 bucket
- S3 bucket with `block_public_access` (all 4 settings true)
- CloudWatch log group with `retention_in_days = 30`
- IAM role for EC2 with least-privilege policy (only the permissions the app needs)

**Validation:** Run `terraform plan` without errors. If you have an AWS account, `terraform apply` to a dev environment.

---

## Domain 3: Application Code (Week 2–3)

### Task

Build a Node.js API for the designer marketplace with:

**Required patterns (must be present in every file):**
- AWS SDK v3 modular imports
- SecretCache pattern for Secrets Manager
- Connection pool at module level (not in handler)
- Structured JSON logging (`console.log(JSON.stringify({...}))`)
- Graceful SIGTERM shutdown handler
- `app.set('trust proxy', 1)` for ALB

**Required routes:**

```
POST /auth/verify    — Cognito JWT verification middleware test
POST /portfolios     — Create portfolio (presign S3 upload)
GET  /portfolios     — List all portfolios (paginated)
GET  /portfolios/:id — Get single portfolio
POST /portfolios/:id/files/presign   — Step 1: presign S3 upload
POST /portfolios/:id/files/:fid/confirm — Step 3: confirm after direct S3 upload
```

**Evaluation criteria:**
- No hardcoded credentials (immediate fail)
- SecretCache used (not per-request GetSecretValue)
- S3 upload uses 3-step presigned URL pattern (not streaming through Node)
- Responds with `{ requestId, error }` on errors (never stack trace in production)

---

## Domain 4: Frontend Integration (Week 3)

### Task

Build a React frontend with:

**Required:**
- `useAuth()` hook wrapping Cognito token management
- `api.js` with axios interceptors (auth header, 401 redirect)
- `useFileUpload()` hook with progress tracking (XHR, not fetch)
- `ErrorBoundary` component that sends errors to `/api/frontend-errors`
- Environment variable: `VITE_API_URL` pointing to the backend
- Vite build config with manual chunks (vendor, router, query)

**Portfolio upload flow:**
1. Designer clicks "Upload Work"
2. Selects file → progress bar appears
3. File uploads directly to S3 (XHR, `PUT` to presigned URL)
4. Confirm step called on success
5. Portfolio appears in gallery

---

## Domain 5: Monitoring and Incident Response (Week 4)

### Task

Set up monitoring and write an incident response runbook.

**CloudWatch setup:**
- Metric filter on `/ecs/marketplace-api` for ERROR level logs
- CloudWatch alarm: > 5 errors/min for 3 consecutive minutes → SNS → email
- CloudWatch alarm: p99 latency > 2000ms for 3 minutes → SNS → email
- Dashboard: error rate, p99 latency, active connections, RDS connections

**Runbook document** (1–2 pages) covering:
- How to tail live logs: `aws logs tail /ecs/marketplace-api --follow`
- How to query errors in the last hour: Logs Insights query
- How to check ECS service health: CLI command
- How to check ALB target health: CLI command
- How to roll back a bad deploy: `rollback_ecs` function
- Who to notify and how (Slack channel, PagerDuty, etc.)

---

## Domain 6: Cost Review (Week 4)

### Task

After deploying (or estimating) the startup architecture:

1. Run the monthly cost breakdown script (from `cost-optimization.md`)
2. Identify the top 3 cost drivers
3. Propose one optimization for each:
   - Is NAT Gateway data transfer too high? → Add S3 VPC endpoint
   - Is RDS over-provisioned? → Downsize instance class
   - Is EC2 on-demand? → Switch to Reserved / Savings Plan

**Deliverable:** A cost optimization report:

```
Current monthly cost: $XX
Optimization 1: [Name] — saves $XX/mo — implementation: [how]
Optimization 2: [Name] — saves $XX/mo — implementation: [how]
Optimization 3: [Name] — saves $XX/mo — implementation: [how]
Projected optimized cost: $XX (XX% reduction)
```

---

## Grading Rubric

| Domain | Pass Criteria | Bonus |
|---|---|---|
| Architecture | All services justified, cost estimate within 20% of actual | Migration plan with specific triggers |
| IaC | `terraform plan` clean, all required patterns present | `terraform apply` to real AWS account |
| Backend | All 5 patterns present, no hardcoded credentials | Full test suite (Jest) |
| Frontend | 3-step upload flow works, error boundary present | React Query with optimistic updates |
| Monitoring | All 3 alarms set, runbook covers all scenarios | CloudWatch dashboard JSON in Terraform |
| Cost | Top 3 drivers identified, optimization plan present | At least one optimization implemented |

---

## Completion Checklist

- [ ] Architecture diagram created
- [ ] Service selection table filled out
- [ ] Terraform code: `terraform plan` succeeds
- [ ] Node.js API: all 5 required patterns present
- [ ] Node.js API: 3-step S3 presigned URL flow works
- [ ] React: `useFileUpload()` hook with progress bar
- [ ] React: `ErrorBoundary` reports to backend
- [ ] CloudWatch: 2 alarms configured
- [ ] Incident runbook: all 5 scenarios covered
- [ ] Cost report: 3 optimizations identified
- [ ] All code: zero hardcoded credentials

Completing this project means you've built a production-grade AWS MERN stack end-to-end. You understand not just how to use each service, but why — which is what separates engineers who can set up a demo from engineers who can own a production system.
