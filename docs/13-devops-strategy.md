# 13 — DevOps Strategy

Reproducible builds, safe deploys, observable production. Runbooks:
`.claude/commands/{build,deploy,release}.md`.

## 1. Environments

| Env         | Purpose               | Infra                                                 |
| ----------- | --------------------- | ----------------------------------------------------- |
| local       | dev                   | Docker Compose (pg, redis, typesense, minio, mailpit) |
| development | shared integration    | small EKS namespace                                   |
| staging     | prod-like pre-release | EKS namespace + RDS/ElastiCache                       |
| production  | live                  | EKS + RDS Multi-AZ + ElastiCache + CloudFront         |

Config: 12-factor, env-only, typed Zod-validated `env.ts`. Secrets in AWS Secrets Manager.

## 2. Containers

Multi-stage Dockerfiles, Next.js `output: standalone`, distroless/slim runner, non-root, pinned
base digests. Images tagged with git SHA + semver, scanned by Trivy (fail HIGH/CRITICAL).

## 3. Orchestration

Kubernetes (EKS) + **Helm** charts per env (`values.{staging,prod}.yaml`). Nginx ingress;
HPA autoscaling on CPU/RPS; liveness/readiness probes; resource requests + limits; PodDisruption
budgets; separate worker deployment for jobs.

## 4. CI/CD (GitHub Actions)

```
lint → typecheck → unit+integration → e2e → CodeQL → Trivy → build → push(ECR)
   → migrate(Job) → helm upgrade staging --atomic → smoke
   → manual approval → helm upgrade prod --atomic → monitor
```

- Turborepo remote cache for fast, reproducible builds.
- **Dependabot** (deps) + **CodeQL** (SAST) + **Trivy** (containers/deps) + secret scanning.
- Zero-downtime rolling deploys; `--atomic` auto-rollback; `helm rollback` for manual.

## 5. Database ops

Prisma migrations run as a **pre-deploy Job**, additive + backward-compatible
(expand→migrate→contract). Automated RDS backups + periodic **restore drills**. PITR enabled.

## 6. Networking & edge

Route 53 → CloudFront (static + immutable download artifacts) → ALB/Nginx ingress → pods.
TLS everywhere; HSTS; WAF on the edge.

## 7. Reliability

Multi-AZ RDS + Redis; stateless app tier (all state in PG/Redis/S3); graceful shutdown
(drain + close connections); idempotent jobs; circuit-breaking/fallbacks for external services.

## 8. IaC & change management

Infrastructure as code (Helm + Terraform for AWS resources), reviewed like app code,
least-privilege IAM. No manual prod changes. Every deploy traceable to a git SHA.

## 9. Cost

Right-sized requests/limits, autoscaling floors, CDN offload, Turbo cache to cut CI minutes,
S3 lifecycle policies for old download artifacts.
