# CI/CD Snippets Cheatsheet (GitHub Actions)

## Basic build-and-push workflow

```yaml
name: Build and Push
on:
  push:
    branches: [main]
    tags: ["v*"]
  pull_request:
    branches: [main]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: docker/setup-buildx-action@v3

      - name: Build (test only, no push)
        if: github.event_name == 'pull_request'
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          load: true
          tags: myapp:test
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Login to registry
        if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')
        uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}

      - name: Extract metadata (tags/labels)
        if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ghcr.io/${{ github.repository }}
          tags: |
            type=sha
            type=ref,event=branch
            type=semver,pattern={{version}}
            type=raw,value=latest,enable={{is_default_branch}}

      - name: Build and push
        if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha
          cache-to: type=gha,mode=max
```

## Test job (run before build/push)

```yaml
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - name: Build test stage
        uses: docker/build-push-action@v5
        with:
          context: .
          target: test
          load: true
          tags: myapp:test
          cache-from: type=gha
      - name: Run tests
        run: docker run --rm myapp:test npm test
```

## Trivy scan gate

```yaml
  scan:
    runs-on: ubuntu-latest
    needs: build
    steps:
      - uses: actions/checkout@v4
      - name: Build image for scanning
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          load: true
          tags: myapp:scan
      - name: Run Trivy
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: myapp:scan
          severity: CRITICAL
          exit-code: "1"
          ignore-unfixed: true
          trivyignores: .trivyignore
```

## Job gating with `needs:` and `if:`

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    steps: [...]

  build:
    runs-on: ubuntu-latest
    needs: test
    steps: [...]

  scan:
    runs-on: ubuntu-latest
    needs: build
    steps: [...]

  push:
    runs-on: ubuntu-latest
    needs: [test, build, scan]
    if: github.ref == 'refs/heads/main'
    steps: [...]

  deploy:
    runs-on: ubuntu-latest
    needs: push
    if: github.ref == 'refs/heads/main'
    steps: [...]
```

## ECS deploy step

```yaml
      - name: Update ECS service
        run: |
          aws ecs update-service \
            --cluster my-cluster \
            --service my-service \
            --force-new-deployment
```

## .trivyignore example

```
# CVE-2023-XXXXX: transitive dep, no fix available, low risk for our usage
# Tracking: JIRA-1234, review by 2026-09-01
CVE-2023-XXXXX
```

## Common mistakes

- Pushing on every PR (PRs from forks shouldn't have registry credentials).
- Rebuilding the image for staging AND production separately — promote the SAME image/digest instead.
- No `cache-from`/`cache-to` — every CI run is a cold build.
- Scan job runs but nothing depends on it (`needs: [scan]` missing from push job).
