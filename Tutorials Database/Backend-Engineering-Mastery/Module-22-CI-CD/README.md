# Module 22 — CI/CD

> Automated build → test → deploy on every change is how teams ship fast *and* safely. This module covers pipeline design, the quality/security gates that belong in CI, deployment strategies (blue-green, canary, rolling), GitOps as the 2026 delivery model, and rollback. Builds on Module 21 (deploy targets); companion: `Production-Checklist.md`.

---

## 1. Theory

### 1.1 CI vs CD vs CD

- **Continuous Integration (CI):** every push is automatically built and tested, so integration problems surface in minutes, not at a painful merge weeks later.
- **Continuous Delivery (CD):** every change that passes CI is *always deployable*; releasing is a button press.
- **Continuous Deployment (CD):** every passing change is automatically released to production. Requires strong tests, observability, and fast rollback.

The goal of the whole discipline: shrink the feedback loop and make releases **small, frequent, and reversible** — small diffs are easier to review, debug, and roll back, which is *safer*, not riskier, than big-bang releases.

### 1.2 The Pipeline as a Series of Gates

A change earns its way to production by passing gates in increasing cost/confidence order:

```
lint/format → unit tests → build → SAST + dependency scan → integration tests
→ build & scan container image → deploy to staging → smoke/e2e → deploy to prod (gated)
```

Fast, cheap checks run first (fail in seconds); slow, expensive ones (e2e, image scans) run later. Every gate that can be automated *must* be — manual gates are where human error and delay live.

### 1.3 Security Gates (shift left)

CI is where supply-chain security lives (Module 11): **SAST** (CodeQL/Semgrep), **dependency scanning + SBOM** (with a patch SLA for criticals), **container image scanning** (Trivy/Grype), **secret scanning** (block commits containing keys), and **signed artifacts/provenance** (SLSA) so what runs in prod is verifiably what CI built.

### 1.4 Deployment Strategies

- **Rolling:** replace instances gradually (Module 21 default). Simple, zero-downtime, but new and old run together briefly.
- **Blue-Green:** run two full environments; switch traffic atomically from blue (old) to green (new). Instant rollback (switch back), but double the infra during cutover.
- **Canary:** route a small % of traffic to the new version, watch metrics/SLOs, then ramp. Smallest blast radius; needs good observability and automated analysis.
- **Feature flags:** decouple *deploy* from *release* — ship code dark, enable for a cohort, kill instantly without a redeploy. The finest-grained, fastest rollback there is.

### 1.5 GitOps (the 2026 delivery model)

Git is the single source of truth for *desired* infrastructure/deploy state; an in-cluster operator (**ArgoCD/Flux**) continuously reconciles the cluster to match Git. Deploys become pull requests; rollbacks become `git revert`; drift is auto-corrected. Auditable, reviewable, and recoverable by design — pairs with IaC (Module 20).

---

## 2. Visual Explanations

### 2.1 Pipeline

```
push ─▶ CI: lint ─▶ unit ─▶ build ─▶ SAST+depscan ─▶ integration ─▶ image build+scan
                                                                          │
                                                            push image to registry
                                                                          │
   GitOps: bump image tag in config repo (PR) ─▶ ArgoCD reconciles ─▶ staging
                                                          │ smoke/e2e pass
                                                          ▼
                                                 canary 5% → 25% → 100% (watch SLOs)
                                                          │ SLO breach?
                                                          ▼  auto-rollback (git revert)
```

### 2.2 Canary With Automated Analysis

```
v2 at 5%:  monitor error rate + p95 vs v1 baseline for 10 min
  healthy → 25% → 50% → 100%
  SLO burn / error spike → halt + roll back automatically (no human in the loop at 3am)
```

---

## 3. Code Examples

### 3.1 Beginner — CI Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml — runs on every push/PR.
name: ci
on: [push, pull_request]
jobs:
  build-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: "22", cache: "npm" }   # supported LTS (Module 01/20)
      - run: npm ci
      - run: npm run lint
      - run: npm test -- --coverage      # unit tests with coverage gate
      - run: npm run build
```

### 3.2 Intermediate — Adding Security Gates

```yaml
  security:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - run: npm ci
      - run: npm audit --audit-level=high     # dependency vulnerabilities (fail on high+)
      - uses: github/codeql-action/analyze@v3  # SAST
      - name: Scan container image
        uses: aquasecurity/trivy-action@master
        with: { image-ref: "registry.example.com/orders-api:${{ github.sha }}", severity: "HIGH,CRITICAL", exit-code: "1" }
      - name: Generate SBOM
        uses: anchore/sbom-action@v0           # CycloneDX SBOM artifact (Module 11)
```

### 3.3 Advanced — Build, Push, and Bump GitOps Config

```yaml
  release:
    needs: [build-test, security]
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build & push immutable image
        run: |
          IMAGE=registry.example.com/orders-api:${{ github.sha }}
          docker build -t "$IMAGE" .
          docker push "$IMAGE"
      - name: Bump image tag in GitOps config repo (deploy = a PR)
        run: |
          git clone https://x:${{ secrets.GITOPS_TOKEN }}@github.com/org/deploy-config
          cd deploy-config
          yq -i '.image.tag = "${{ github.sha }}"' apps/orders/values.yaml
          git commit -am "orders-api → ${{ github.sha }}" && git push
          # ArgoCD detects the change and reconciles the cluster — no kubectl from CI.
```

### 3.4 Production — ArgoCD App + Canary (Argo Rollouts)

```yaml
# Argo Rollouts: progressive canary with automated metric analysis + auto-rollback.
apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata: { name: orders-api }
spec:
  replicas: 10
  strategy:
    canary:
      steps:
        - setWeight: 5
        - pause: { duration: 10m }
        - analysis:                          # query Prometheus; abort if error rate too high
            templates: [{ templateName: error-rate-slo }]
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 100
  selector: { matchLabels: { app: orders-api } }
  template:
    spec:
      containers:
        - name: orders-api
          image: registry.example.com/orders-api:LATEST_SHA
---
apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata: { name: error-rate-slo }
spec:
  metrics:
    - name: error-rate
      interval: 1m
      successCondition: "result < 0.01"      # < 1% errors or the rollout auto-aborts
      provider:
        prometheus:
          address: http://prometheus:9090
          query: |
            sum(rate(http_request_duration_seconds_count{app="orders-api",status=~"5.."}[5m]))
            / sum(rate(http_request_duration_seconds_count{app="orders-api"}[5m]))
```

---

## 4. Production Notes

### Performance
- Cache dependencies and Docker layers; parallelize independent jobs. A 30-minute pipeline kills the fast-feedback benefit — keep PR CI under ~10 minutes.

### Reliability
- **Every deploy needs a tested rollback** (not just "theoretically possible"). GitOps makes rollback a `git revert`; blue-green makes it a traffic switch; flags make it a toggle.
- Database migrations must be **backward-compatible** and decoupled from code deploys (expand → migrate → contract), so a rollback of code doesn't break against a migrated schema (Module 06/07).
- Run smoke tests post-deploy in staging *and* prod; gate promotion on them.

### Security
- Shift security left: SAST, dependency + image scanning, secret scanning, and signed/provenanced artifacts as **blocking** gates. CI credentials are high-value — scope them tightly (Module 11, A08).

### Cost
- CI minutes and artifact storage add up; prune old images, right-size runners, and cache aggressively (FinOps, Module 20).

### Monitoring
- Track DORA metrics: deployment frequency, lead time, change-failure rate, MTTR. Tie canary analysis to SLOs (Module 18) so bad deploys auto-abort.

---

## 5. Interview Questions

**Junior** — What is CI/CD and why run tests on every push? · What's a build artifact?

**Mid-Level** — Compare blue-green, canary, and rolling deployments. · What security checks belong in a pipeline?

**Senior** — Design a pipeline with quality + security gates and a canary rollout that auto-rolls-back on SLO breach. · How do you deploy a breaking DB migration with zero downtime and safe rollback?

**Staff** — Roll out GitOps + progressive delivery across 20 teams: standards, golden pipeline, and guardrails. · How do you balance continuous deployment speed against change-failure risk org-wide?

---

## 6. Common Mistakes

| Mistake | Why it happens | Impact | Prevention |
|---|---|---|---|
| Manual deploys / manual gates | "Faster for now" | Human error, slow, unrepeatable | Automate the whole path; GitOps |
| No rollback plan (only "redeploy") | Optimism | Long outages when a deploy is bad | Tested rollback: revert/switch/flag |
| Coupling DB migration to code deploy | Simplicity | Rollback breaks against new schema | Expand→migrate→contract; backward-compatible |
| Big-bang releases | Batching changes | Large blast radius, hard to debug | Small, frequent, reversible deploys |
| No security gates in CI | "We'll scan later" | Vulnerable deps/images shipped | SAST + dep/image/secret scanning as gates |
| Mutable image tags (`:latest`) | Convenience | Can't reproduce or pin what's running | Immutable tags/digests (git SHA) |
| Slow pipeline (30+ min) | Accreted over time | Devs batch changes; feedback loop dies | Parallelize, cache, keep PR CI < ~10 min |
