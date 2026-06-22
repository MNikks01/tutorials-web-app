# Module 13 — Production Architectures: Theory

## What Is a Production Architecture?

A production architecture is the set of AWS services, configurations, and patterns that work together to serve real user traffic safely, reliably, and economically. It differs from a development setup in three fundamental ways: **redundancy** (multiple failure zones), **observability** (you know when something breaks before users tell you), and **security** (least-privilege, encryption everywhere, no hardcoded credentials).

---

## Architecture Progression for MERN Apps

### Stage 1: Startup / Prototype (~$35/month)

The simplest deployable architecture uses a single EC2 instance with all components on one machine. It's appropriate when:
- You have fewer than 1,000 DAU
- Downtime for deploys is acceptable
- Team size is 1–2 engineers

**Components:** EC2 t3.small + Elastic IP + Nginx reverse proxy + MongoDB Atlas free tier + S3 + CloudFront

**Limitations:** Single point of failure. A deploy, instance restart, or AZ outage takes the whole app down.

---

### Stage 2: High Availability (~$200/month)

The HA architecture eliminates all single points of failure. It uses:
- **ALB** (distributes traffic across multiple instances)
- **Auto Scaling Group** (replaces failed instances automatically)
- **RDS Multi-AZ** (standby DB in a second AZ, automatic failover < 60 seconds)
- **ElastiCache Redis** (session/cache layer, Multi-AZ)

**When to upgrade:** When 99.9% uptime (< 8.7 hours downtime/year) becomes a requirement — typically at Series A or first enterprise customer.

---

### Stage 3: Container-Based (~$300/month)

Replaces EC2 with ECS Fargate for:
- **Zero server management** — no patching, no AMI updates
- **Faster deploys** — rolling update with health-checked containers
- **Better scaling** — tasks start in ~30 seconds vs EC2's ~5 minutes
- **Fargate Spot** — up to 70% cost savings for non-critical tasks

---

### Stage 4: Multi-Region (~$800+/month)

Replicates the full stack across two AWS regions for disaster recovery. Uses:
- Route 53 failover routing with health checks
- RDS Global Database (cross-region read replicas, < 1 second replication lag)
- S3 Cross-Region Replication
- CloudFront (inherently global edge network)

**When needed:** RTO < 15 minutes, RPO < 1 minute, or compliance requirements (financial services, healthcare).

---

### Stage 5: Multi-Tenant SaaS (~$500+/month)

Adds tenant isolation on top of the HA or container architecture:
- **Cognito** with `custom:tenant_id` attribute injected into JWTs
- **PostgreSQL Row-Level Security** enforced at the DB engine level
- **S3 prefix isolation** (`tenants/{tenantId}/`) for file storage
- **Pre-token Lambda** injects tenant context into every access token

---

## Key Architectural Principles

### Defense in Depth

No single security control should be the only barrier. Layer: network (VPC/SG) + application (auth middleware) + database (RLS). A breach at the network layer should still be stopped by the application layer.

### Immutable Infrastructure

Never SSH into production and make changes. Instead: update Terraform or the Docker image, deploy through CI/CD. This ensures production is always reproducible and auditable.

### 12-Factor App Alignment

Production MERN apps should follow the 12-factor methodology:
- **Config from environment** — no hardcoded values; use Secrets Manager + SSM
- **Stateless processes** — no in-memory sessions; use Redis or JWT
- **Disposability** — containers start fast and shut down gracefully on SIGTERM
- **Logs as streams** — write JSON to stdout; let CloudWatch collect them
- **Backing services as attached resources** — DB/Redis are just connection strings; swap without code changes

### Blast Radius Containment

Design so that a failure in one component doesn't cascade. ALB health checks stop routing to failed tasks. Circuit breakers prevent retry storms. DLQs capture failed async messages without losing them.

---

## The CAP Theorem in Practice

MERN apps typically make these tradeoffs:

| Data | Choice | Reason |
|------|--------|--------|
| User sessions | Availability over Consistency | Slightly stale session data is acceptable |
| Orders/payments | Consistency over Availability | Can never show user wrong order state |
| Product catalog | Availability (cached) | Read-heavy; eventual consistency fine |
| RDS Multi-AZ failover | Consistency (brief unavailability) | ~60s downtime to switch to standby |

---

## Cost vs Reliability Tradeoffs

| Component | Single AZ (dev) | Multi-AZ (prod) | Cost difference |
|-----------|-----------------|-----------------|-----------------|
| RDS | db.t3.micro ~$13/mo | db.t3.medium Multi-AZ ~$100/mo | 7.7× |
| NAT Gateway | 1 gateway $32/mo | 2 gateways (HA) $64/mo | 2× |
| ALB | Not needed | $16+/mo | New cost |
| ECS | 1 task | 2+ tasks across AZs | 2× |

The jump from single-AZ to HA roughly 5–8× the infrastructure cost. This is why most startups start single-AZ and upgrade when they have customers.

---

## Summary

Production architectures evolve with the business. Start simple, design for the next stage, and upgrade when business requirements (uptime SLAs, compliance, scale) justify the cost. The most common mistake is over-engineering too early — a $35/month architecture is appropriate for a product with 100 users.
