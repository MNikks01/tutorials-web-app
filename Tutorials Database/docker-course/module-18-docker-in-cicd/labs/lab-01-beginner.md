# Lab 01 (Beginner) — GitHub Actions: Build and Test a Docker Image

## Objectives

- Create a Node.js project with a multi-stage Dockerfile (`test`/`production` targets)
- Write a GitHub Actions workflow that builds and runs the test stage
- Verify the workflow fails when tests fail, and passes when they don't

## Prerequisites

- A GitHub account and a new (or existing) repository
- Git installed locally

## Steps

### Step 1: Create the project

```bash
mkdir lab18-cicd && cd lab18-cicd
git init -q

mkdir src test
cat > src/math.js << 'EOF'
function add(a, b) { return a + b; }
module.exports = { add };
EOF

cat > test/math.test.js << 'EOF'
const { add } = require('../src/math');
const assert = require('assert');

assert.strictEqual(add(2, 3), 5, 'add(2,3) should be 5');
console.log('All tests passed');
EOF

cat > package.json << 'EOF'
{
  "name": "lab18-cicd",
  "version": "1.0.0",
  "scripts": {
    "test": "node test/math.test.js",
    "start": "node src/math.js"
  }
}
EOF
```

### Step 2: Multi-stage Dockerfile with `test` target

```bash
cat > Dockerfile << 'EOF'
# syntax=docker/dockerfile:1
FROM node:18-alpine AS base
WORKDIR /app
COPY package.json ./
RUN npm install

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

### Step 3: Verify locally before pushing to CI

```bash
docker build --target test -t lab18:test .
docker build --target production -t lab18:prod .
```

### Step 4: Write the GitHub Actions workflow

```bash
mkdir -p .github/workflows
cat > .github/workflows/ci.yml << 'EOF'
name: CI

on:
  push:
    branches: ["**"]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Set up Docker Buildx
        uses: docker/setup-buildx-action@v3

      - name: Build and run test stage
        uses: docker/build-push-action@v5
        with:
          context: .
          target: test
          load: true
          tags: lab18:test
          cache-from: type=gha
          cache-to: type=gha,mode=max

  build:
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
          tags: lab18:prod
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Smoke test the production image
        run: docker run --rm lab18:prod
EOF
```

### Step 5: Commit and push to GitHub

```bash
cat > .gitignore << 'EOF'
node_modules
EOF

git add .
git commit -q -m "Initial commit with CI workflow"
git branch -M main

# Create a repo on GitHub first, then:
# git remote add origin https://github.com/<your-username>/lab18-cicd.git
# git push -u origin main
```

### Step 6: Watch the workflow run

```bash
# In the GitHub UI: Actions tab -> CI workflow -> watch "test" and "build" jobs
echo "Check the Actions tab in your GitHub repository"
```

### Step 7: Break a test and observe CI failure

```bash
sed -i "s/add(2, 3), 5/add(2, 3), 999/" test/math.test.js
git add . && git commit -q -m "Break test intentionally"
# git push

# Locally, confirm the same failure:
docker build --target test -t lab18:test-broken . || echo "PASS: build correctly failed"
```

### Step 8: Fix and confirm CI passes again

```bash
sed -i "s/add(2, 3), 999/add(2, 3), 5/" test/math.test.js
git add . && git commit -q -m "Fix test"
# git push
```

## Expected Output

- Step 3: both targets build successfully locally
- Step 6: GitHub Actions shows `test` job passing, then `build` job running and passing
- Step 7: local build fails with an `AssertionError`; if pushed, CI's `test` job would fail and `build` would not run (due to `needs: test`)
- Step 8: CI passes again

## Verification Checklist

- [ ] Dockerfile has separate `test` and `production` targets sharing a `base`
- [ ] Local `docker build --target test` runs `npm test` during the build
- [ ] GitHub Actions workflow has `test` and `build` jobs with `needs: test` dependency
- [ ] Confirmed (locally, and ideally in CI) that a failing test fails the build before `production` is built

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker build --target test` succeeds even with a broken test | `RUN npm test` exit code not propagating, or test script doesn't `assert`/exit non-zero | Confirm `node test/math.test.js` exits non-zero on failure (Node's `assert` throws, causing non-zero exit) |
| GitHub Actions workflow doesn't trigger | Workflow file not in `.github/workflows/`, or YAML syntax error | Validate YAML; check the Actions tab for "workflow file issue" warnings |
| `cache-from: type=gha` errors locally | GHA cache backend only works within GitHub Actions runners | This is expected — for local testing, omit the cache lines or use `type=local` |

## Cleanup

```bash
docker rmi lab18:test lab18:prod lab18:test-broken 2>/dev/null
cd .. && rm -rf lab18-cicd
```
