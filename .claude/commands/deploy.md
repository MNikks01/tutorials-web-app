# Command: Deploy

Environments: `local → development → staging → production`. AWS + Kubernetes + Helm.

## Pipeline (GitHub Actions)

1. CI gate: lint → typecheck → test → e2e → build → CodeQL → Trivy scan.
2. Build + push images tagged with git SHA to registry (ECR).
3. **Run DB migrations as a pre-deploy Job** (not in app start). Backward-compatible only.
4. Helm upgrade with new image tag → rolling update.
5. Smoke tests against the new revision; auto-rollback on failed health checks.

## Promote

```bash
# staging (auto on merge to main)
helm upgrade docshub-staging ./infra/helm -f infra/helm/values.staging.yaml \
  --set image.tag=$GIT_SHA --namespace staging --wait --atomic

# production (manual approval / tagged release)
helm upgrade docshub-prod ./infra/helm -f infra/helm/values.prod.yaml \
  --set image.tag=$GIT_SHA --namespace prod --wait --atomic
```

`--atomic` auto-rolls back on failure. `--wait` blocks on readiness.

## Pre-deploy checklist

- [ ] Migrations additive + tested on staging. [ ] Secrets present in secret manager.
- [ ] Feature flags set. [ ] Rollback tag known. [ ] On-call aware for risky changes.

## Rollback

```bash
helm rollback docshub-prod <previous-revision> --namespace prod
```

If a migration must be reverted, apply the compensating migration — never delete applied ones.

## Post-deploy

Watch Sentry error rate + PostHog + dashboards for 30 min. Confirm Core Web Vitals + health.
