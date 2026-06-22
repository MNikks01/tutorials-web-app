# Lab 03 (Advanced) — Full Pipeline: Metadata Tagging + GitHub Actions Cache

## Objectives

- Use `docker/metadata-action` for automatic, comprehensive image tagging
- Configure GitHub Actions cache (`type=gha`) for fast rebuilds
- Build a complete pipeline mirroring the Module 18 README's full pattern

## Prerequisites

- Completed Labs 01 and 02
- Docker Hub account and repo secrets configured (`DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN`)

## Steps

### Step 1: Set up the project (reuse from Lab 01, with version tagging)

```bash
mkdir lab18-full && cd lab18-full
git init -q

mkdir src test
cat > src/math.js << 'EOF'
function add(a, b) { return a + b; }
function multiply(a, b) { return a * b; }
module.exports = { add, multiply };
EOF

cat > test/math.test.js << 'EOF'
const { add, multiply } = require('../src/math');
const assert = require('assert');
assert.strictEqual(add(2, 3), 5);
assert.strictEqual(multiply(2, 3), 6);
console.log('All tests passed');
EOF

cat > package.json << 'EOF'
{
  "name": "lab18-full",
  "version": "1.0.0",
  "scripts": { "test": "node test/math.test.js" }
}
EOF

cat > Dockerfile << 'EOF'
# syntax=docker/dockerfile:1
FROM node:18-alpine AS base
WORKDIR /app
COPY package.json ./
RUN --mount=type=cache,target=/root/.npm npm install

FROM base AS test
COPY . .
RUN npm test

FROM base AS production
COPY src ./src
ENV NODE_ENV=production
USER node
CMD ["node", "src/math.js"]
EOF
```

### Step 2: Full pipeline workflow with metadata-action

```bash
mkdir -p .github/workflows
cat > .github/workflows/ci-full.yml << 'EOF'
name: Full CI/CD Pipeline

on:
  push:
    branches: [main]
    tags: ['v*']
  pull_request:

env:
  IMAGE_NAME: docker.io/${{ secrets.DOCKERHUB_USERNAME }}/lab18-full

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - name: Run tests
        uses: docker/build-push-action@v5
        with:
          context: .
          target: test
          load: true
          tags: lab18-full:test
          cache-from: type=gha,scope=test
          cache-to: type=gha,mode=max,scope=test

  build-and-scan:
    needs: test
    runs-on: ubuntu-latest
    outputs:
      image-tags: ${{ steps.meta.outputs.tags }}
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3

      - name: Generate metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.IMAGE_NAME }}
          tags: |
            type=sha,prefix=,format=short
            type=ref,event=branch
            type=semver,pattern={{version}}
            type=raw,value=latest,enable={{is_default_branch}}

      - name: Build production image
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          load: true
          tags: ${{ steps.meta.outputs.tags }}
          cache-from: type=gha,scope=build
          cache-to: type=gha,mode=max,scope=build

      - name: Scan with Trivy
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: ${{ env.IMAGE_NAME }}:${{ github.sha }}
          severity: CRITICAL
          exit-code: '1'
        continue-on-error: false

  push:
    needs: build-and-scan
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main' || startsWith(github.ref, 'refs/tags/v')
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          username: ${{ secrets.DOCKERHUB_USERNAME }}
          password: ${{ secrets.DOCKERHUB_TOKEN }}

      - name: Generate metadata
        id: meta
        uses: docker/metadata-action@v5
        with:
          images: ${{ env.IMAGE_NAME }}
          tags: |
            type=sha,prefix=,format=short
            type=ref,event=branch
            type=semver,pattern={{version}}
            type=raw,value=latest,enable={{is_default_branch}}

      - name: Build and push
        uses: docker/build-push-action@v5
        with:
          context: .
          target: production
          push: true
          tags: ${{ steps.meta.outputs.tags }}
          labels: ${{ steps.meta.outputs.labels }}
          cache-from: type=gha,scope=build
EOF
```

### Step 3: Test metadata-action output locally (using `act` or manual review)

```bash
# Without `act`, manually verify the tag patterns by reviewing docker/metadata-action docs
# for the tag types used: type=sha, type=ref, type=semver, type=raw

echo "Expected tags for a push to main with sha abc1234:"
echo "  ${IMAGE_NAME:-myorg/lab18-full}:abc1234"
echo "  ${IMAGE_NAME:-myorg/lab18-full}:main"
echo "  ${IMAGE_NAME:-myorg/lab18-full}:latest"

echo ""
echo "Expected tags for a push of tag v1.2.0:"
echo "  ${IMAGE_NAME:-myorg/lab18-full}:1.2.0"
```

### Step 4: Commit, push, and trigger on `main`

```bash
cat > .gitignore << 'EOF'
node_modules
EOF
git add .
git commit -q -m "Full pipeline with metadata tagging and GHA cache"
git branch -M main
# git remote add origin https://github.com/<your-username>/lab18-full.git
# git push -u origin main
```

### Step 5: Create and push a version tag

```bash
git tag v1.0.0
# git push origin v1.0.0
echo "This should trigger the pipeline and produce tag :1.0.0 in addition to :latest and :<sha>"
```

### Step 6: Verify cache effectiveness — second run should be faster

```bash
# Make a trivial change and push again
echo "// comment" >> src/math.js
git add . && git commit -q -m "Trivial change to test cache"
# git push
# Compare the "test" job duration between first and second runs in the Actions UI -
# the npm install step should show cache hits via the BuildKit cache mount
```

## Expected Output

- Step 4: pipeline runs, builds tags `:<sha>`, `:main`, `:latest`
- Step 5: pipeline runs again, ALSO produces `:1.0.0` from the version tag
- Step 6: second run's `npm install` step is noticeably faster due to `type=gha` cache

## Verification Checklist

- [ ] `docker/metadata-action` generates SHA, branch, and `latest` tags on push to `main`
- [ ] Pushing a `v*` tag additionally generates a semver tag
- [ ] `type=gha` cache reduces build time on subsequent runs
- [ ] `push` job only runs on `main` or version tags, not on PRs (verify with a PR)
- [ ] All tags visible in Docker Hub repository after a successful run

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `type=semver` tag not generated | Tag doesn't match `v*` pattern, or `pattern={{version}}` mismatch | Ensure git tag is exactly `vX.Y.Z` format |
| Cache doesn't seem to help | Different `scope` values between runs, or cache evicted (GHA cache has size/retention limits) | Use consistent `scope` names; GHA cache entries expire after 7 days of no access |
| `push` job runs on PRs unexpectedly | `if:` condition evaluated unexpectedly for PR events | `github.ref` for PRs is `refs/pull/N/merge`, not a branch — the existing condition correctly excludes this, but double-check with a debug echo |

## Cleanup

```bash
docker rmi lab18-full:test 2>/dev/null
cd .. && rm -rf lab18-full
# Remember to delete the GitHub repo and Docker Hub images if created for this lab
```

## Reflection

This lab assembled the complete CI/CD pattern: cached multi-stage builds, automated comprehensive tagging, security gating, and conditional deployment — directly applicable to any Node.js project. Module 19 takes these pushed images and deploys them to AWS (ECS/Fargate/EC2).
