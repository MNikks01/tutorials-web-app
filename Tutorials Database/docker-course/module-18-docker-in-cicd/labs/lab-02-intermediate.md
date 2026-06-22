# Lab 02 (Intermediate) — Add Trivy Scanning and Conditional Push

## Objectives

- Add Trivy vulnerability scanning to the Lab 01 pipeline
- Make push conditional on branch (`main` only)
- Demonstrate a pipeline failing due to a critical vulnerability

## Prerequisites

- Completed Lab 01 (or recreate the project)
- A Docker Hub account (for the push step) — or skip push and just demonstrate the scan gate

## Steps

### Step 1: Extend the Dockerfile to use an older, more vulnerable base (for demonstration)

```bash
cd lab18-cicd   # from Lab 01

cat > Dockerfile.vulnerable << 'EOF'
# syntax=docker/dockerfile:1
FROM node:14 AS base
WORKDIR /app
COPY package.json ./
RUN npm install

FROM base AS test
COPY . .
RUN npm test

FROM base AS production
COPY src ./src
ENV NODE_ENV=production
CMD ["node", "src/math.js"]
EOF
```

### Step 2: Update the workflow with scanning and conditional push

```bash
cat > .github/workflows/ci.yml << 'EOF'
name: CI

on:
  push:
    branches: ["**"]
  pull_request:

env:
  IMAGE_NAME: docker.io/${{ secrets.DOCKERHUB_USERNAME }}/lab18-cicd

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: docker/setup-buildx-action@v3
      - name: Build and run test stage
        uses: docker/build-push-action@v5
        with:
          context: .
          file: Dockerfile.vulnerable
          target: test
          load: true
          tags: lab18:test
          cache-from: type=gha
          cache-to: type=gha,mode=max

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
          file: Dockerfile.vulnerable
          target: production
          load: true
          tags: lab18:prod
          cache-from: type=gha
          cache-to: type=gha,mode=max

      - name: Scan with Trivy
        uses: aquasecurity/trivy-action@master
        with:
          image-ref: lab18:prod
          severity: CRITICAL,HIGH
          exit-code: '0'   # set to '1' to enforce the gate (lab starts permissive)
          format: table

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
          file: Dockerfile.vulnerable
          target: production
          push: true
          tags: |
            ${{ env.IMAGE_NAME }}:${{ github.sha }}
            ${{ env.IMAGE_NAME }}:latest
          cache-from: type=gha
EOF
```

### Step 3: Run locally to see scan output before pushing to CI

```bash
docker build -f Dockerfile.vulnerable --target production -t lab18:prod .

docker run --rm -v /var/run/docker.sock:/var/run/docker.sock \
  -v trivy-cache:/root/.cache/ \
  aquasecurity/trivy:latest image --severity CRITICAL,HIGH lab18:prod | tee scan-report.txt

grep -E "Total" scan-report.txt
```

### Step 4: Commit and push to trigger the pipeline

```bash
git add .
git commit -q -m "Add Trivy scanning (permissive mode) and conditional push"
# git push
```

### Step 5: Flip the gate to enforcing mode

```bash
sed -i "s/exit-code: '0'/exit-code: '1'/" .github/workflows/ci.yml
git add .
git commit -q -m "Enforce Trivy CRITICAL/HIGH gate"
# git push
# Observe: build-and-scan job now FAILS due to node:14 base image CVEs, push job does not run
```

### Step 6: Fix by switching to a patched base image

```bash
sed -i 's/FROM node:14 AS base/FROM node:18-alpine AS base/' Dockerfile.vulnerable
git add .
git commit -q -m "Fix: use node:18-alpine to pass security gate"
# git push
# Observe: build-and-scan job now passes
```

## Expected Output

- Step 3: Trivy reports multiple HIGH/CRITICAL CVEs for `node:14` (Debian-based, older)
- Step 5: CI's `build-and-scan` job fails (`exit-code: 1`), `push` job is skipped (`needs` not satisfied)
- Step 6: switching to `node:18-alpine` reduces CVE count enough to pass the gate (or document remaining accepted-risk findings)

## Verification Checklist

- [ ] Local Trivy scan run and `scan-report.txt` reviewed
- [ ] Pipeline with `exit-code: '0'` runs scan but doesn't block (permissive/reporting mode)
- [ ] Pipeline with `exit-code: '1'` blocks `push` when CRITICAL/HIGH CVEs found
- [ ] Switching base image to `alpine` resolves enough findings to pass (or documented as accepted risk if not)
- [ ] `push` job correctly gated by `if: github.ref == 'refs/heads/main'` — verify it doesn't run on a feature branch push

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `node:18-alpine` STILL fails the CRITICAL gate | Some CVEs may exist in alpine packages too, or Trivy DB updated with new findings | Review the specific CVEs; some may need `--ignore-unfixed` if no patch exists yet, documented as accepted risk |
| `push` job runs on a non-main branch | `if:` condition typo, or workflow triggered differently than expected | Double check `github.ref` value via a debug `run: echo ${{ github.ref }}` step |
| Docker Hub login fails | `DOCKERHUB_USERNAME`/`DOCKERHUB_TOKEN` secrets not configured in repo settings | Repo Settings → Secrets and variables → Actions → add both secrets |

## Cleanup

```bash
docker rmi lab18:test lab18:prod 2>/dev/null
docker volume rm trivy-cache
rm -f scan-report.txt
cd .. && rm -rf lab18-cicd
```
