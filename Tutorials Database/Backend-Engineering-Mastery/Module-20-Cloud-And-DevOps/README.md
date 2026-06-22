# Module 20 — Cloud & DevOps

> Cloud-native is the baseline assumption in 2026, not a differentiator. This module takes "basic AWS" to production literacy: the service-model spectrum, AWS core building blocks, VPC/IAM, Infrastructure as Code, the 12-factor app, multi-region/disaster-recovery, and FinOps (cost as a first-class constraint). Bridges to Module 21 (containers) and Module 22 (CI/CD).

---

## 1. Theory

### 1.1 The Service-Model Spectrum

```
IaaS  (EC2)        you manage: OS, runtime, app        provider: hardware, network
PaaS  (App Runner) you manage: app                     provider: OS, runtime, scaling
FaaS  (Lambda)     you manage: a function              provider: everything else
```

More abstraction = less ops, less control, and different cost/lock-in profiles. The skill is matching the model to the workload: steady high-throughput service → containers on EC2/EKS; spiky/event-driven glue → Lambda; managed data → RDS/DynamoDB.

### 1.2 AWS Core Building Blocks (the 20% you use daily)

- **Compute:** EC2 (VMs), ECS/EKS (containers), Lambda (functions).
- **Storage:** S3 (object storage — the backbone for media/backups/data lakes), EBS (block).
- **Database:** RDS/Aurora (managed Postgres/MySQL), DynamoDB (managed NoSQL), ElastiCache (Redis).
- **Networking:** VPC (your private network), subnets (public/private), ALB/NLB (load balancers), Route 53 (DNS), CloudFront (CDN).
- **Identity:** IAM (who/what can do what — the security backbone).
- **Messaging:** SQS (queues), SNS (pub/sub), Kinesis/MSK (streaming).

### 1.3 VPC & IAM (the two you must get right)

- **VPC:** a private network. Public subnets (internet-facing, e.g., load balancers) and private subnets (app/DB, no direct internet — reach out via NAT gateway). Security groups = stateful, default-deny instance firewalls.
- **IAM:** least privilege, always. Use **roles** (temporary credentials assumed by services) not long-lived access keys. The #1 cloud breach pattern is over-privileged identities and leaked static keys (Module 11).

### 1.4 The 12-Factor App (the contract for cloud-native services)

The load-bearing factors: **config in the environment** (never in code — Module 11 secrets), **stateless processes** (state in backing services so you can scale/restart freely), **explicit dependencies**, **disposability** (fast startup + graceful shutdown — Module 01), **dev/prod parity**, **logs as event streams** (to stdout, collected externally — Module 18).

### 1.5 Infrastructure as Code (IaC)

Provision infrastructure with versioned, reviewable, declarative code (**Terraform**, Pulumi, CloudFormation/CDK) instead of clicking in a console. Benefits: reproducibility, peer review, drift detection, disaster recovery (rebuild from code). The 2026 default pairs IaC with **GitOps** (Module 22).

### 1.6 Multi-Region, DR, and FinOps

- **RTO** (how fast you must recover) and **RPO** (how much data loss is tolerable) define your DR strategy: backup/restore → pilot light → warm standby → active-active, in increasing cost and decreasing RTO.
- **FinOps:** cloud cost is an architectural constraint. Right-size instances, autoscale, use spot/savings plans for tolerant workloads, tier storage, and watch egress (Module 02). The 2026 microservices-consolidation wave is cost-driven (Research Report).

---

## 2. Visual Explanations

### 2.1 A Standard Multi-AZ VPC

```
                Internet
                   │
            ┌──────▼───────┐
            │  ALB (public  │  public subnets (AZ-a, AZ-b)
            │  subnets)     │
            └──────┬───────┘
        ┌──────────┼──────────┐
   ┌────▼────┐         ┌──────▼───┐  private subnets (no inbound internet)
   │ App (AZ-a)│        │ App (AZ-b)│  outbound via NAT gateway
   └────┬────┘         └──────┬───┘
        └──────────┬──────────┘
              ┌─────▼─────┐
              │ RDS primary│ (AZ-a)  ── sync replica → (AZ-b) for failover
              └───────────┘
```

### 2.2 DR Strategies (cost vs RTO)

```
Backup/Restore   cheap   RTO hours      (restore from S3 backups)
Pilot Light      $       RTO ~10s of min (core running, scale up on failover)
Warm Standby     $$      RTO minutes    (scaled-down full copy, scale up)
Active-Active    $$$$    RTO seconds    (both regions serve; hardest consistency)
```

---

## 3. Code Examples

### 3.1 Beginner — 12-Factor Config From the Environment

```typescript
// Config comes from the environment, validated at boot. No secrets in code (Module 11).
import { z } from "zod";
const Env = z.object({
  DATABASE_URL: z.string().url(),
  REDIS_URL: z.string().url(),
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
});
export const env = Env.parse(process.env); // fail fast if misconfigured, before serving traffic
```

### 3.2 Intermediate — Terraform for an S3 Bucket + Least-Privilege Role

```hcl
# main.tf — declarative, version-controlled infrastructure.
resource "aws_s3_bucket" "uploads" {
  bucket = "myapp-uploads-prod"
}
resource "aws_s3_bucket_public_access_block" "uploads" {
  bucket                  = aws_s3_bucket.uploads.id
  block_public_acls       = true   # secure by default — no accidental public buckets
  block_public_policy     = true
  restrict_public_buckets = true
}

# Role the app assumes — can read/write ONLY this bucket (least privilege, Module 11).
resource "aws_iam_role_policy" "app_s3" {
  role = aws_iam_role.app.id
  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Effect   = "Allow",
      Action   = ["s3:GetObject", "s3:PutObject"],
      Resource = "${aws_s3_bucket.uploads.arn}/*"   # scoped to this bucket only
    }]
  })
}
```

### 3.3 Advanced — Autoscaling Policy (scale on the right signal)

```hcl
# Scale the service on a SLO-relevant signal (request count or p95 latency), not just CPU.
resource "aws_appautoscaling_policy" "rps" {
  name               = "scale-on-requests"
  policy_type        = "TargetTrackingScaling"
  resource_id        = aws_appautoscaling_target.svc.resource_id
  scalable_dimension = "ecs:service:DesiredCount"
  service_namespace  = "ecs"
  target_tracking_scaling_policy_configuration {
    target_value = 1000   # target ~1000 req/min per task
    predefined_metric_specification {
      predefined_metric_type = "ALBRequestCountPerTarget"
    }
    scale_in_cooldown  = 120  # avoid flapping
    scale_out_cooldown = 30   # scale out fast, in slow
  }
}
```

### 3.4 Production — App Health Endpoints for Cloud Load Balancers

```typescript
// Cloud LBs and orchestrators (Module 21) need liveness vs readiness distinction.
// Liveness: is the process alive? (restart if not)  Readiness: can it serve? (route traffic if yes)
app.get("/livez", (_req, res) => res.status(200).json({ ok: true }));

app.get("/readyz", async (_req, res) => {
  try {
    await Promise.all([db.ping(), redis.ping()]); // ready only if deps are reachable
    res.status(200).json({ ready: true });
  } catch {
    res.status(503).json({ ready: false }); // LB stops sending traffic until deps recover
  }
});
```

---

## 4. Production Notes

### Performance
- Place compute near data (same region/AZ); use CloudFront/CDN for static + cacheable dynamic content (Module 09). Cross-AZ chatter adds latency and egress cost.

### Reliability
- Multi-AZ by default for stateful services (RDS Multi-AZ, replicas across AZs). Decide RTO/RPO explicitly and **test failover** — an untested DR plan is a hope (Module 06).
- Readiness probes gate traffic so deploys/restarts don't serve 500s during warmup.

### Security
- IAM least privilege + roles over static keys; private subnets for app/DB; secrets in Secrets Manager/KMS; encrypt at rest and in transit; never public-by-default buckets (Module 11).

### Cost (FinOps)
- Right-size, autoscale, spot/savings plans for tolerant workloads, S3 lifecycle tiering (hot→IA→Glacier), and **cost alerts** on spend anomalies. Tag resources for per-team cost attribution.

### Monitoring
- Cloud-native metrics (CloudWatch) + your app telemetry (OTel, Module 18); alert on SLO burn, not raw CPU.

---

## 5. Interview Questions

**Junior** — IaaS vs PaaS vs FaaS? · What is S3 used for? · What is IAM?

**Mid-Level** — Explain public vs private subnets and NAT in a VPC. · Why config-in-environment and stateless processes (12-factor)?

**Senior** — Design a multi-AZ architecture for a web app: LB, subnets, RDS, autoscaling. · How do you manage secrets and least-privilege access across services?

**Staff** — Define a multi-region DR strategy for a product with a 5-minute RTO and near-zero RPO, and justify the cost. · Stand up an org-wide IaC + cost-governance (FinOps) practice for 30 teams.

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Long-lived IAM access keys, over-broad perms | Easy to set up | Leaked keys → breach; large blast radius | Roles + least privilege + rotation |
| Click-ops (manual console changes) | Faster short-term | Drift, no review, unreproducible | Infrastructure as Code (Terraform) |
| Public S3 buckets / DB in public subnet | Default-open mindset | Data exposure | Block public access; private subnets |
| Secrets/config in code or images | Convenience | #1 breach cause | Env config + Secrets Manager/KMS |
| Autoscale on CPU only | Simplest metric | Scales late for I/O-bound services | Scale on request count / p95 latency |
| Untested DR / no RTO-RPO defined | "We have backups" | Recovery fails when it matters | Define RTO/RPO; rehearse failover |
| Ignoring egress/cross-AZ cost | Invisible until the bill | Surprise spend | Keep traffic local; CDN; cost alerts |
