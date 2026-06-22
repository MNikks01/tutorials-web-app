# Lab 01 (Beginner) — `.dockerignore`, Layer Ordering, Size Comparison

## Objectives

- Measure the effect of `.dockerignore` on build context size
- Reorder a Dockerfile for optimal caching
- Compare image sizes before/after optimization

## Prerequisites

- Docker installed

## Steps

### Step 1: Create a project with a large irrelevant directory

```bash
mkdir lab16-perf && cd lab16-perf
mkdir -p src node_modules/.cache
echo "console.log('hello')" > src/index.js
cat > package.json << 'EOF'
{ "name": "lab16", "version": "1.0.0", "dependencies": { "express": "^4.19.2" } }
EOF

# Simulate a large node_modules (pretend pre-existing install)
dd if=/dev/zero of=node_modules/.cache/bigfile bin=1M count=20 2>/dev/null || \
  dd if=/dev/zero of=node_modules/.cache/bigfile bs=1M count=20

git init -q   # simulate a .git directory
echo "some git internals" > .git/some-file
```

### Step 2: Build WITHOUT `.dockerignore` — observe context size

```bash
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install --omit=dev
CMD ["node", "src/index.js"]
EOF

docker build -t lab16:no-ignore . 2>&1 | head -5
```

### Step 3: Add `.dockerignore` and rebuild

```bash
cat > .dockerignore << 'EOF'
node_modules
.git
*.log
EOF

docker build -t lab16:with-ignore . 2>&1 | head -5
```

Compare the "Sending build context to Docker daemon" line (or BuildKit's transfer size) between Step 2 and Step 3.

### Step 4: Reorder the Dockerfile for caching

```bash
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY src ./src
CMD ["node", "src/index.js"]
EOF

docker build -t lab16:ordered .
```

### Step 5: Demonstrate cache behavior — change source only

```bash
echo "console.log('hello v2')" > src/index.js

echo "--- Rebuild with optimal order (npm install should be CACHED) ---"
time docker build -t lab16:ordered .
```

### Step 6: Demonstrate the anti-pattern — `COPY . .` before install

```bash
cat > Dockerfile.bad << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install --omit=dev
CMD ["node", "src/index.js"]
EOF

docker build -f Dockerfile.bad -t lab16:bad .

echo "console.log('hello v3')" > src/index.js

echo "--- Rebuild with bad order (npm install should RE-RUN) ---"
time docker build -f Dockerfile.bad -t lab16:bad .
```

### Step 7: Compare final image sizes

```bash
docker images lab16 --format "table {{.Tag}}\t{{.Size}}"
```

## Expected Output

- Step 3: build context significantly smaller with `.dockerignore` (excludes the 20MB `node_modules` and `.git`)
- Step 5: build log shows `CACHED` for the `npm install` step
- Step 6: build log shows `npm install` RE-RUNNING (not cached) despite only `src/index.js` changing
- Step 7: all image sizes roughly similar (this lab focuses on build speed via caching, not final size — Module 11 covers multi-stage size reduction)

## Verification Checklist

- [ ] `.dockerignore` reduces build context size measurably
- [ ] Optimal ordering (Step 4/5) shows `CACHED` for `npm install` after a source-only change
- [ ] Anti-pattern ordering (Step 6) shows `npm install` re-running after the same kind of change
- [ ] Understand WHY: layer cache keys depend on the COPY'd content's hash

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `dd` command syntax error | macOS vs Linux `dd` flag differences | Use the second form shown (`bs=1M count=20`) |
| Build context size not shown | Newer BuildKit output format hides this by default | Use `docker build --progress=plain ...` to see detailed step-by-step output including transfer sizes |
| `npm install` always re-runs even with good ordering | `package.json` itself changed (e.g., timestamps via `git checkout`) | Confirm only `src/index.js` was modified between builds |

## Cleanup

```bash
cd .. && rm -rf lab16-perf
```
