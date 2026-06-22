# Module 11: DevOps & CI/CD — Production Best Practices

## Pipeline Checklist

- [ ] OIDC for AWS auth — no long-lived access keys in CI
- [ ] Tests run before deploy — deploy blocked if tests fail
- [ ] Docker images tagged with git SHA (not `latest`)
- [ ] ECR lifecycle policy — max 10 images retained
- [ ] ECS deployment circuit breaker enabled with auto-rollback
- [ ] `wait-for-service-stability: true` — workflow blocks until stable
- [ ] CloudFront invalidation for frontend deploys
- [ ] Separate workflows for frontend and backend
- [ ] Environment protection rules for production (require review)
- [ ] Rollback script tested and documented

## Secret Management in CI

Never store AWS credentials in GitHub Secrets. Use OIDC.

For non-AWS secrets (Slack webhook, Stripe test key):
```yaml
# Repository secrets → fine for test/API keys
env:
  STRIPE_TEST_KEY: ${{ secrets.STRIPE_TEST_KEY }}

# GitHub Environments → separate secrets per environment
environment: production
env:
  STRIPE_LIVE_KEY: ${{ secrets.STRIPE_LIVE_KEY }}
```

For production secrets your app uses at runtime: Secrets Manager (not CI env vars).

## Branch Protection Rules

In GitHub → Settings → Branches → Add rule for `main`:
- ✅ Require a pull request before merging
- ✅ Require status checks to pass (add: `test` job)
- ✅ Require branches to be up to date before merging
- ✅ Require linear history
- ✅ Do not allow bypassing the above settings

## Deployment Notifications (Slack)

```yaml
- name: Notify Slack on success
  if: success()
  uses: slackapi/slack-github-action@v1.26.0
  with:
    payload: |
      {
        "text": "✅ *${{ github.repository }}* deployed successfully\n SHA: `${{ github.sha }}`"
      }
  env:
    SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}

- name: Notify Slack on failure
  if: failure()
  uses: slackapi/slack-github-action@v1.26.0
  with:
    payload: |
      {
        "text": "🚨 *${{ github.repository }}* deploy FAILED\n SHA: `${{ github.sha }}`\n Workflow: ${{ github.server_url }}/${{ github.repository }}/actions/runs/${{ github.run_id }}"
      }
  env:
    SLACK_WEBHOOK_URL: ${{ secrets.SLACK_WEBHOOK_URL }}
```

## Caching for Faster Pipelines

```yaml
- uses: actions/setup-node@v4
  with:
    node-version: 20
    cache: npm              # Cache ~/.npm across runs

- uses: actions/cache@v4   # Cache Docker layers
  with:
    path: /tmp/.buildx-cache
    key: ${{ runner.os }}-buildx-${{ github.sha }}
    restore-keys: ${{ runner.os }}-buildx-

- uses: docker/setup-buildx-action@v3   # Use BuildKit

- uses: docker/build-push-action@v5
  with:
    cache-from: type=local,src=/tmp/.buildx-cache
    cache-to:   type=local,dest=/tmp/.buildx-cache-new,mode=max
```

Typical speedup: 3-minute builds → 45-second builds with layer caching.

## Smoke Tests After Deploy

```yaml
- name: Smoke test
  run: |
    # Wait for deployment
    sleep 30

    # Test health endpoint
    STATUS=$(curl -sf -o /dev/null -w "%{http_code}" https://api.yourdomain.com/api/health)
    echo "Health check: $STATUS"
    [ "$STATUS" = "200" ] || { echo "FAILED"; exit 1; }

    # Test auth endpoint
    STATUS=$(curl -sf -o /dev/null -w "%{http_code}" https://api.yourdomain.com/api/users)
    echo "Users endpoint: $STATUS"
    [ "$STATUS" = "401" ] || { echo "FAILED - expected 401 for unauthed"; exit 1; }

    echo "All smoke tests passed"
```
