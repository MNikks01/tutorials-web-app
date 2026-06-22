# Lab 02 (Intermediate) — Cache Optimization Experiment

## Objectives

- Quantitatively measure the impact of instruction ordering on build time
- Use `--no-cache` to establish baselines

## Steps

### Step 1: Set up a project with a "slow" dependency install

```bash
mkdir cache-lab && cd cache-lab
cat > package.json << 'EOF'
{
  "name": "cache-lab",
  "version": "1.0.0",
  "dependencies": {
    "express": "^4.19.2",
    "lodash": "^4.17.21",
    "moment": "^2.30.1",
    "axios": "^1.6.7"
  }
}
EOF
cat > server.js << 'EOF'
console.log("v1");
EOF
```

### Step 2: BAD Dockerfile — source copied before install

```dockerfile
# Dockerfile.bad
FROM node:18-alpine
WORKDIR /app
COPY . .
RUN npm install --omit=dev
CMD ["node", "server.js"]
```

### Step 3: GOOD Dockerfile — deps installed before source copy

```dockerfile
# Dockerfile.good
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
CMD ["node", "server.js"]
```

### Step 4: Baseline build (cold cache) for both

```bash
docker build --no-cache -f Dockerfile.bad -t cache-bad:1 .
docker build --no-cache -f Dockerfile.good -t cache-good:1 .
```

### Step 5: Change only `server.js` (not `package.json`)

```bash
echo 'console.log("v2");' > server.js
```

### Step 6: Rebuild both and time them

```bash
echo "--- BAD (source change) ---"
time docker build -f Dockerfile.bad -t cache-bad:2 .

echo "--- GOOD (source change) ---"
time docker build -f Dockerfile.good -t cache-good:2 .
```

### Step 7: Observe build output

For `cache-bad`, `npm install` should run again (no `CACHED` marker).
For `cache-good`, `npm install` should show `CACHED`.

## Expected Output

- `cache-bad` rebuild: `npm install` re-executes (several seconds, downloading packages)
- `cache-good` rebuild: `npm install` shows `CACHED [3/5] RUN npm install --omit=dev`, build completes in a fraction of the time

## Verification Checklist

- [ ] Both Dockerfiles build successfully on first pass
- [ ] After a source-only change, `cache-bad` re-runs `npm install`
- [ ] After the same change, `cache-good` reuses the cached `npm install` layer
- [ ] Measured time difference recorded (`time` output)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Both show CACHED | Docker may cache based on context hash even for `COPY . .` if nothing in context changed | Make sure you actually edited `server.js` and saved |
| `npm install` always re-runs even in "good" | `package.json`/`package-lock.json` timestamps or content changed unexpectedly | Use `git status` / `diff` to confirm only `server.js` changed |

## Why This Matters

In a real Node project with 500+ dependencies, `npm install`/`npm ci` can take 30-120 seconds. In CI, this runs on **every commit**. Proper layer ordering can reduce CI build times from minutes to seconds for source-only changes — a direct, measurable cost and developer-experience win.
