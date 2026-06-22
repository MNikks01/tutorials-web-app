# Project 10 — Capstone: Production Infrastructure

## Overview

This is the integration project: combine everything from Projects 01-09 into one cohesive repository that represents a realistic, production-grade containerized platform. This is the project you walk through in interviews — treat it accordingly: real commit history, a real README, real documentation of trade-offs.

**Primary Modules:** All of them. This is the synthesis.

## Requirements

A single repository (monorepo recommended) containing:

- The MERN application (Project 03), production-hardened (Project 05)
- CI/CD pipeline (Project 06) that tests, builds, scans, and pushes images
- Deployment to AWS ECS (Project 07) — OR Kubernetes manifests (Module 20) as an alternative/additional target
- Monitoring (Project 08) and centralized logging (Project 09)
- Comprehensive documentation: architecture, runbooks, and an incident response plan

## Acceptance Criteria

- [ ] **Architecture diagram** (Mermaid, in the root README) showing every component: client, api, database, monitoring stack, logging stack, CI/CD pipeline, and AWS (or Kubernetes) deployment target — all in one diagram
- [ ] **`docker-compose.yml` + overrides** that bring up the ENTIRE local stack (app + monitoring + logging) with one command
- [ ] **CI/CD pipeline** green on `main`, with test/build/scan/push all passing, producing properly tagged images
- [ ] **Deployed environment** (AWS ECS or local Kubernetes via kind, your choice — document which and why) that's reachable and serving traffic
- [ ] **Monitoring dashboard** showing real metrics from the deployed environment (not just local)
- [ ] **Centralized logs** queryable from the deployed environment
- [ ] **Security**: Trivy scan results for all images committed (or linked from CI artifacts), with all CRITICAL findings resolved or explicitly documented as accepted risk with justification
- [ ] **`ARCHITECTURE.md`**: explains every architectural decision — why Compose networks are structured this way, why these resource limits, why this logging approach, why ECS vs Kubernetes (or both)
- [ ] **`RUNBOOK.md`**: at least 3 realistic incident scenarios (e.g., "API pods/tasks are crash-looping," "database connection pool exhausted," "disk full from logs") with diagnosis steps referencing the specific tools from Module 17 and resolution steps
- [ ] **`POSTMORTEM.md`**: a fictional (but realistic) postmortem for one incident, written in the blameless format — root cause, timeline, impact, action items
- [ ] **Cost/teardown documentation**: if AWS resources are involved, exact teardown commands and confirmation of $0 ongoing cost

## Suggested Architecture

```mermaid
graph TB
    subgraph "CI/CD"
        GH[GitHub Actions:<br/>test -> build -> scan -> push]
    end

    subgraph "Local Dev (docker compose)"
        Client1[client]
        API1[api]
        Mongo1[(mongo)]
        Prom1[prometheus]
        Loki1[loki]
        Graf1[grafana]
    end

    subgraph "AWS Production (ECS Fargate)"
        ALB[ALB] --> ClientTask[client tasks]
        ALB --> APITask[api tasks]
        APITask --> SecretsM[Secrets Manager]
        APITask --> CW[CloudWatch Logs]
        APITask --> DocDB[(DocumentDB / Atlas)]
    end

    GH -->|push images| ECR[ECR]
    ECR --> ClientTask
    ECR --> APITask
    GH -->|update-service| ALB
```

## Implementation Guide

This project is intentionally open-ended — you're assembling, not following a script. A suggested order:

1. **Consolidate**: bring Projects 03 and 05's Compose files into this repo as the foundation
2. **Layer in observability**: add Project 08's Prometheus/Grafana and Project 09's Loki/Promtail as additional Compose services (consider a `docker-compose.observability.yml` overlay)
3. **Wire up CI/CD**: bring Project 06's pipeline in, extending it to build/scan/push every service's image
4. **Choose and execute a deployment target**: ECS (Project 07) and/or Kubernetes manifests derived from Module 20's mappings — document your choice
5. **Validate end-to-end**: deploy, generate load, confirm metrics appear in Grafana and logs appear in Loki, sourced from the deployed environment (not just local)
6. **Write the documentation suite**: `ARCHITECTURE.md`, `RUNBOOK.md`, `POSTMORTEM.md` — these are often what hiring managers actually read most closely
7. **Practice presenting it**: be ready to do a 10-15 minute walkthrough of this repo in an interview — what it does, why you made each major decision, and what you'd do differently with more time/budget

## Evaluation — How to Self-Assess

Ask yourself, for each module of this course, "does my capstone demonstrate this?" If the answer is no for several modules, that's your prioritized list of what to add before calling this "portfolio-ready."

## Stretch Goals

- Add a staging environment, separate from production, with its own pipeline stage
- Add infrastructure-as-code (Terraform/CDK/Pulumi) for the AWS resources, with state stored remotely
- Write a short blog post or LinkedIn write-up about what you built — concrete public evidence of your skills is as valuable as the repo itself
