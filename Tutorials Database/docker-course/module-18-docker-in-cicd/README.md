# Module 18 — Docker in CI/CD

## Folder Structure

```
module-18-docker-in-cicd/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module covers automating Docker builds, tests, scans, and deployments using GitHub Actions (the most common CI/CD platform for this audience), with patterns that transfer to GitLab CI, Jenkins, and others.

---

## 2. Why This Topic Exists

Manual `docker build && docker push` doesn't scale, isn't reproducible, and skips quality gates (tests, scans). CI/CD pipelines automate the entire path from `git push` to a deployed, verified container image.

---

## 3. Problem It Solves

- "Every developer builds images slightly differently"
- "We forgot to run tests before deploying and shipped a broken image"
- "How do we automatically build, tag, scan, and push images on every merge?"

---

## 4. Pipeline Architecture

```mermaid
graph LR
    Push[git push] --> Trigger[CI Triggered]
    Trigger --> Build["docker build<br/>--target test"]
    Build --> Test[Run unit tests<br/>in test stage]
    Test -->|pass| BuildProd["docker build<br/>--target production"]
    Test -->|fail| Fail[Pipeline fails]
    BuildProd --> Scan[Trivy scan]
    Scan -->|critical CVEs| Fail
    Scan -->|clean| Tag["Tag: git-sha, branch"]
    Tag --> Push2[Push to ECR/Docker Hub]
    Push2 --> Deploy[Deploy to staging/prod]
```

---

## 5. GitHub Actions — Basic Build and Push

```yaml
# .github/workflows/docker-build.yml
name: Build and Push

on:
  push:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Log in to Docker Hub
        uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Build and push
        uses: docker/build-push-action@v5
        with:
          context: .
          push: true
          tags: |
            myorg/myapp:latest
            myorg/myapp:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

---

## 6. Multi-Stage Builds in CI — Test Then Build (Module 11 pattern)

```dockerfile
# syntax=docker/dockerfile:1
FROM node:18-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM deps AS test
COPY . .
RUN npm test

FROM deps AS build
COPY . .
RUN npm run build

FROM node:18-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
USER node
CMD ["node", "dist/server.js"]
```

```yaml
# CI runs the test stage explicitly - fails the job if tests fail
- name: Run tests
  run: docker build --target test -t myapp:test .

- name: Build production image
  if: success()
  run: docker build --target production -t myapp:${{ github.sha }} .
```

---

## 7. Full Pipeline: Build, Test, Scan, Push, Deploy

```yaml
name: CI/CD Pipeline

on:
  push:
    branches: [main]
  pull_request:

env:
  IMAGE_NAME: myorg/myapp

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Build test stage
        run: docker build --target test -t myapp:test .

  build-and-scan:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3

      - name: Build production image
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          load: true
          tags: ${{ env.IMAGE_NAME }}:${{ github.sha }}
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Scan with Trivy
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: ${{ env.IMAGE_NAME }}:${{ github.sha }}
          severity: CRITICAL,HIGH
          exit-code: '1'

  push:
    needs: build-and-scan
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}
      - uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          push: true
          tags: |
            ${{ env.IMAGE_NAME }}:${{ github.sha }}
            ${{ env.IMAGE_NAME }}:latest
          cache-from: type=gha

  deploy:
    needs: push
    runs-on: ubuntu-latest
    steps:
      - name: Deploy to staging (placeholder)
        run: echo "Deploy ${{ env.IMAGE_NAME }}:${{ github.sha }} to staging"
```

---

## 8. Tagging Strategy in CI (Recap from Module 10)

```yaml
- uses: docker/metadata-action@v5
  id: meta
  with:
    images: myorg/myapp
    tags: |
      type=sha,prefix=
      type=ref,event=branch
      type=semver,pattern={{version}}
      type=raw,value=latest,enable={{is_default_branch}}
```

This generates tags like `myorg/myapp:a1b2c3d`, `myorg/myapp:main`, `myorg/myapp:v1.2.0`, `myorg/myapp:latest` — automatically, from a single action.

---

## 9. AWS ECR in CI

```yaml
- name: Configure AWS credentials
  uses: aws-actions/configure-aws-credentials@v4
  with:
    role-to-assume: arn:aws:iam::123456789012:role/github-actions-ecr
    aws-region: us-east-1

- name: Login to ECR
  id: ecr-login
  uses: aws-actions/amazon-ecr-login@v2

- name: Build and push to ECR
  uses: docker/build-push-action@v5
  with:
    context: .
    push: true
    tags: ${{ steps.ecr-login.outputs.registry }}/myapp:${{ github.sha }}
```

**Key point**: `role-to-assume` uses **OIDC federation** — no long-lived AWS access keys stored as GitHub secrets. GitHub's OIDC token is exchanged for temporary AWS credentials.

---

## 10. Real-World Use Cases

- A pull request triggers `--target test` build only (fast feedback, no push)
- Merge to `main` triggers full pipeline: test → build → scan → push → deploy to staging
- A git tag (`v1.2.0`) triggers a production deployment pipeline with manual approval gate

---

## 11. Production Use Cases

- **GitHub Actions cache (`type=gha`)** dramatically speeds up CI builds by persisting BuildKit cache between runs
- **OIDC federation** to cloud providers (AWS, GCP, Azure) eliminates long-lived credentials in CI secrets
- **Matrix builds** for multi-architecture images (`linux/amd64`, `linux/arm64`) using `docker buildx build --platform`

---

## 12. Common Mistakes

1. Pushing on every PR (wastes registry storage/bandwidth) — push only on merge to main/tags
2. Not caching — every CI run rebuilds from scratch, wasting minutes
3. Storing long-lived cloud credentials as CI secrets instead of using OIDC
4. Scanning AFTER pushing — vulnerable images already in the registry before the gate fails
5. `:latest` as the only tag — can't roll back to a specific previous build

---

## 13. Best Practices

- Test stage as a separate, fast-failing job before building production images
- Scan before push, fail the pipeline on critical/high CVEs
- Use BuildKit cache (`type=gha` for GitHub Actions)
- Tag with git SHA always, plus semantic version tags for releases
- Use OIDC for cloud authentication, not static keys
- Separate "build/test/scan" (every PR) from "push/deploy" (main branch / tags only)

---

## 14. Security Considerations

- Never echo secrets in CI logs (`docker build --build-arg SECRET=$VALUE` would expose it in `docker history` AND CI logs — use `--secret` mounts, Module 15)
- Pin GitHub Actions to commit SHAs or trusted versions (`uses: docker/build-push-action@v5`, ideally pinned to a digest) to prevent supply-chain attacks via compromised actions
- Restrict who can trigger deployment workflows (branch protection, required reviewers)

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Write a GitHub Actions workflow that builds and tests a Node.js Docker image
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Add Trivy scanning and conditional push based on branch
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Full pipeline with `docker/metadata-action` tagging and GitHub Actions cache

---

## Assignments

1. Write a `.github/workflows/ci.yml` for the Module 13 API that builds the `test` stage and runs `npm test` (add a trivial test file if needed).
2. Add Trivy scanning to your pipeline with `exit-code: 1` on CRITICAL findings; intentionally introduce a vulnerable dependency and confirm the pipeline fails.
3. Configure `docker/metadata-action` to generate SHA + branch + latest tags, and verify the generated tags by examining the action's output.
4. (Conceptual) Write out the IAM trust policy JSON that would allow GitHub Actions OIDC to assume a role for ECR push, scoped to a specific repository.

---

## Interview Questions

**Q1: Why should image scanning happen before pushing to a registry, not after?**
> If scanning happens after push, a vulnerable image is briefly (or not-so-briefly) available in the registry and could be pulled/deployed by another automated process before the scan completes and fails. Scanning before push ensures only images that pass the security gate ever reach the registry — "shift left."

**Q2: What's the benefit of a multi-stage Dockerfile with a `test` target for CI?**
> CI can run `docker build --target test` to execute the test suite inside an environment identical to production (same base image, same dependencies) without needing a separate test-runner setup. If tests pass, the SAME Dockerfile's `production` target is built — guaranteeing what's tested is structurally what's deployed (same dependency versions, same base image).

**Q3: Why is OIDC federation preferred over storing AWS access keys as GitHub secrets?**
> Static access keys are long-lived credentials that, if leaked (e.g., via a compromised Action or logged accidentally), grant persistent access until manually rotated. OIDC federation issues short-lived, scoped credentials per workflow run — GitHub's OIDC token proves the workflow's identity (repo, branch) to AWS STS, which issues temporary credentials. Nothing long-lived is stored, and access can be scoped to specific repos/branches via the IAM trust policy.

**Q4: How would you tag images in CI to support both "always deploy latest from main" and "roll back to a specific previous build"?**
> Tag every build from `main` with both `:latest` (for "always deploy newest") AND the git SHA (`:a1b2c3d`, immutable, for rollback). Deployment configs should reference the SHA tag (or digest) for reproducibility — `:latest` is convenient for humans/dashboards but shouldn't be what's actually deployed, since rolling back `:latest` requires re-pushing an old image under that tag.

**Q5: What's the risk of using `--build-arg` to pass secrets into a Docker build, even if the final image doesn't reference them?**
> `ARG` values are recorded in the image's build history (`docker history` shows each layer's command, including `ARG` values used in `RUN` commands) and may also appear in CI logs. Even if the final stage of a multi-stage build doesn't `COPY` anything referencing the secret, intermediate layers/cache may still contain it. `--secret` (BuildKit) mounts the secret only into the filesystem during a specific `RUN`, never persisting it in any layer or image history.

---

## Advanced Concepts

- **Reusable workflows / composite actions**: DRY up common CI patterns across multiple repos
- **Progressive delivery**: canary/blue-green deployments triggered from CI, often via Kubernetes (Module 20) or service mesh traffic shifting
- **Build provenance/attestations**: SLSA framework, `docker buildx build --attest type=provenance` — cryptographically verifiable records of how an image was built

---

## Summary

- CI/CD automates build → test → scan → push → deploy using the multi-stage Dockerfile patterns from Module 11
- GitHub Actions with `docker/build-push-action`, BuildKit cache, and Trivy scanning form a solid baseline pipeline
- OIDC federation eliminates long-lived cloud credentials
- Tag strategy (SHA + branch + semver) enables both continuous deployment and rollback

**Next:** [Module 19 — Docker in AWS](../module-19-docker-in-aws/README.md) — ECR, ECS, Fargate, EC2 deployment patterns.
