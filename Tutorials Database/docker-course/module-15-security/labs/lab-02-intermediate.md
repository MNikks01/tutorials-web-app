# Lab 02 (Intermediate) — Scan Images with Trivy and Remediate

## Objectives

- Install and run Trivy against an image
- Identify and fix vulnerabilities by changing the base image and pinning versions
- Compare scan results before/after

## Prerequisites

- Docker installed
- Internet access to pull Trivy and vulnerability databases

## Steps

### Step 1: Install Trivy (via container — no local install needed)

```bash
alias trivy='docker run --rm -v /var/run/docker.sock:/var/run/docker.sock -v trivy-cache:/root/.cache/ aquasec/trivy:latest'
trivy --version
```

> Note: this mounts the Docker socket into the Trivy container so it can access local images — acceptable here because Trivy is a trusted, well-known tool, but recall Module 15 Section 8's warning about doing this casually with arbitrary images.

### Step 2: Build a deliberately outdated image

```bash
mkdir lab15-scan && cd lab15-scan
cat > package.json << 'EOF'
{
  "name": "scan-test",
  "version": "1.0.0",
  "dependencies": {
    "express": "4.16.0"
  }
}
EOF

cat > Dockerfile << 'EOF'
FROM node:14
WORKDIR /app
COPY package.json .
RUN npm install
COPY . .
CMD ["node", "-e", "console.log('hello')"]
EOF

docker build -t lab15-scan:old .
```

### Step 3: Scan the old image

```bash
trivy image --severity HIGH,CRITICAL lab15-scan:old | tee scan-old.txt
echo "--- Summary ---"
grep -E "Total|CRITICAL|HIGH" scan-old.txt | head -20
```

### Step 4: Remediate — newer base image, alpine variant, updated dependency

```bash
cat > package.json << 'EOF'
{
  "name": "scan-test",
  "version": "1.0.0",
  "dependencies": {
    "express": "^4.19.2"
  }
}
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY . .
CMD ["node", "-e", "console.log('hello')"]
EOF

docker build -t lab15-scan:new .
```

### Step 5: Scan the new image and compare

```bash
trivy image --severity HIGH,CRITICAL lab15-scan:new | tee scan-new.txt
echo "--- Summary (old) ---"
grep -E "Total" scan-old.txt
echo "--- Summary (new) ---"
grep -E "Total" scan-new.txt
```

### Step 6: Fail a build based on scan results (CI simulation)

```bash
trivy image --severity CRITICAL --exit-code 1 lab15-scan:new
echo "Exit code: $?"

trivy image --severity CRITICAL --exit-code 1 lab15-scan:old
echo "Exit code: $?"
```

### Step 7: Generate an SBOM

```bash
docker sbom lab15-scan:new || trivy image --format cyclonedx --output sbom.json lab15-scan:new
cat sbom.json | python3 -m json.tool | head -30
```

## Expected Output

- Step 3: scan-old shows multiple HIGH/CRITICAL CVEs (Node 14 + Debian base + old Express)
- Step 5: scan-new shows significantly fewer (often zero CRITICAL) findings
- Step 6: old image scan exits non-zero (would fail CI); new image likely exits 0
- Step 7: SBOM lists all packages/versions in the image

## Verification Checklist

- [ ] Old image has more HIGH/CRITICAL findings than the new image
- [ ] Switching to `alpine` base + updated dependencies measurably reduces vulnerability count
- [ ] `--exit-code 1 --severity CRITICAL` demonstrates the CI gate pattern
- [ ] SBOM generated and inspected

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Trivy DB download is slow first run | Downloading vulnerability database (~hundreds of MB) | Wait; subsequent scans use cached DB (`trivy-cache` volume) |
| `docker sbom` command not found | Feature requires Docker Desktop with SBOM plugin, or different Docker version | Use `trivy image --format cyclonedx` as the fallback shown |
| New image still has findings | Some CVEs are in the base OS packages with no fix yet available | Document as "accepted risk" or try `node:18-alpine` vs `node:18-slim` for different package sets |

## Cleanup

```bash
docker rmi lab15-scan:old lab15-scan:new
docker volume rm trivy-cache
cd .. && rm -rf lab15-scan
```
