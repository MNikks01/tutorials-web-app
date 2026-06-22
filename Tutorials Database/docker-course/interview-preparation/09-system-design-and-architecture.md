# System Design and Architecture

These are open-ended, whiteboard-style prompts. There's no single "correct" answer — interviewers are evaluating your reasoning, your awareness of trade-offs, and whether you can connect Docker-level decisions to broader system design. For each, a suggested approach/diagram is given, but the goal is to practice **talking through** your reasoning out loud.

---

**Prompt 1: Design the containerized architecture for a MERN application expecting 10,000 concurrent users, deployable to AWS.**

> **Suggested approach:** Start by separating concerns into tiers: a stateless `client` (React, served via CDN/S3 + CloudFront in front of, or in addition to, a containerized Nginx — discuss the trade-off of static hosting vs. container for the frontend), a stateless `api` tier (containerized Express, horizontally scalable — emphasize "stateless" means no in-memory session state, sessions go in Redis if needed), and a managed database (DocumentDB or MongoDB Atlas rather than self-hosted MongoDB in a container — discuss why: managed backups, replication, and patching are not where you want to spend engineering effort at this scale). For compute, ECS Fargate behind an ALB with Service Auto Scaling based on request count or CPU (Module 19). Add Redis (ElastiCache) for session storage and caching to keep the API stateless and reduce database load. Draw the diagram: CloudFront -> ALB -> ECS api tasks (private subnets) -> DocumentDB + ElastiCache (private subnets), with Secrets Manager for credentials and CloudWatch for logs/metrics. Discuss scaling bottlenecks: the database is usually the first bottleneck, not the API tier — connection pooling and read replicas become relevant before you need exotic API-tier optimizations.

```mermaid
graph TB
    Users((Users)) --> CF[CloudFront + S3<br/>static client]
    Users --> ALB[ALB]
    ALB --> API1[ECS Task: api]
    ALB --> API2[ECS Task: api]
    ALB --> API3[ECS Task: api]
    API1 --> Redis[(ElastiCache Redis<br/>sessions/cache)]
    API1 --> DocDB[(DocumentDB)]
    API1 --> SM[Secrets Manager]
```

---

**Prompt 2: A team has one large Docker Compose file with 12 services and complains that local development is slow and confusing. How would you restructure it?**

> **Suggested approach:** First diagnose *why* it's slow — likely candidates: every developer runs all 12 services even when working on one feature (resource contention on laptops), `docker compose up --build` rebuilds everything on every code change due to poor layer caching (Module 16), and/or services have tangled `depends_on` chains causing slow, serialized startup. Restructuring options: split into a base `docker-compose.yml` plus optional override files or Compose `profiles` (`docker compose --profile core up` for just the services a frontend developer needs, vs `--profile full` for someone working on integration). Audit each Dockerfile's layer ordering (dependencies before source code). For services a given developer doesn't need to modify, consider running pre-built images from the registry (`image:` instead of `build:`) rather than building locally — trading "always latest code" for "much faster startup" for services that aren't the focus of that developer's work.

---

**Prompt 3: Design a CI/CD pipeline and branching strategy for a team of 8 engineers deploying a containerized application to staging and production.**

> **Suggested approach:** Branching: feature branches -> PR to `main` (with required passing CI: tests, build, scan — Module 18) -> merge to `main` auto-deploys to staging -> a manual approval gate (or a tag push, e.g., `v1.2.3`) deploys to production. Discuss why automatic-prod-on-merge is risky for an 8-person team (insufficient bake time in staging, batch of changes deployed together making rollback attribution harder) versus the overhead of fully manual deploys (slows down legitimate urgent fixes). A middle ground: automatic staging deploys (fast feedback), with production deploys gated behind either a manual `workflow_dispatch` approval or a lightweight release process (tag + changelog). Image tagging (Module 18 Q2): SHA-tagged images built once, the SAME image promoted from staging to production (not rebuilt) — this guarantees what was tested in staging is bit-for-bit what runs in production, eliminating "works in staging, breaks in prod due to a different build" failure modes.

```mermaid
graph LR
    PR[Feature branch PR] -->|CI: test+build+scan| Main[main]
    Main -->|auto deploy| Staging[Staging<br/>same image]
    Staging -->|manual approval / tag| Prod[Production<br/>SAME image promoted]
```

---

**Prompt 4: How would you design a logging and monitoring strategy for a system with 20 microservices across ECS and a Kubernetes cluster?**

> **Suggested approach:** Standardize on structured (JSON) logging across ALL services regardless of platform — this is the single highest-leverage decision, since it makes downstream aggregation tooling-agnostic (Module 14). For metrics, every service exposes `/metrics` in Prometheus format; a Prometheus instance (or managed equivalent — Amazon Managed Prometheus) scrapes both ECS tasks (via service discovery) and Kubernetes pods (via `ServiceMonitor`/annotations). For logs, ECS tasks ship to CloudWatch Logs via `awslogs` driver; Kubernetes pods ship via a Fluent Bit DaemonSet — both ultimately forward to a single aggregation point (e.g., CloudWatch Logs Insights for both, or both forwarding to a shared Loki/Elasticsearch cluster) so engineers have ONE place to search logs regardless of which platform a service runs on. Critically, propagate a `requestId`/trace ID across service boundaries (in HTTP headers) so a single user request can be traced through multiple microservices across both platforms — this is the foundation for distributed tracing (OpenTelemetry) if the system grows further.

---

**Prompt 5: A startup wants to migrate from "everything on one big EC2 instance with Docker Compose" to "properly orchestrated." What questions would you ask before recommending ECS vs. Kubernetes, and what would you recommend for a 5-person engineering team?**

> **Suggested approach:** Questions to ask: How many services, and how complex is their interdependency? Does the team have existing Kubernetes experience, or would this be a first exposure for everyone? Is there a multi-cloud requirement, or is AWS a long-term commitment? What's the team's appetite for operational overhead (Kubernetes has a steeper learning curve and more moving parts to operate, even managed via EKS) versus AWS-native convenience? For a 5-person team fully on AWS with no existing Kubernetes experience, the typical recommendation is ECS Fargate: it directly reuses everything they know about Docker/Compose (Module 19's mapping table), removes server management entirely, and has a much smaller operational surface than even managed Kubernetes. The honest trade-off to surface: if the team anticipates needing the broader Kubernetes ecosystem (specific operators, service mesh, multi-cloud) within 1-2 years, there's a real cost to migrating twice — but for most early-stage teams, "ship features now on ECS, revisit if/when Kubernetes-specific needs become concrete" is the pragmatic answer, and it's a defensible recommendation in an interview because it shows you're optimizing for the team's actual constraints, not for resume-driven architecture.

---

**Prompt 6: How would you handle database schema migrations in a containerized, zero-downtime deployment pipeline?**

> **Suggested approach:** The core tension: a rolling deployment runs OLD and NEW application code simultaneously for a period (Module 18/19/20's rolling update mechanics) — so the database schema must be compatible with BOTH versions during that window. Recommend the "expand/contract" pattern: migrations that ADD things (new nullable columns, new collections/indexes) can run before the new code deploys (old code ignores new columns; Module 13's MongoDB schema flexibility makes "additive" changes especially low-risk). Migrations that REMOVE or RENAME things must be split across multiple deploys: deploy 1 adds the new field and writes to BOTH old and new fields; deploy 2 (after the first is fully rolled out and verified) switches reads to the new field; deploy 3 removes the old field. Discuss running migrations as a separate step in the pipeline (a one-off task/Job, not baked into the application container's startup) — Module 19/20's "Job"/"one-off task" patterns — so migrations have a clear, auditable execution record separate from application deployment, and can be retried independently if they fail.
