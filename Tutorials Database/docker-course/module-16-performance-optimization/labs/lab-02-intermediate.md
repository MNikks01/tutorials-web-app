# Lab 02 (Intermediate) — BuildKit Cache Mounts and Build Benchmarking

## Objectives

- Use BuildKit `--mount=type=cache` for npm
- Benchmark builds with and without cache mounts after a `package-lock.json` change
- Inspect layer sizes with `docker history`

## Prerequisites

- Docker with BuildKit enabled (default in modern Docker)

## Steps

### Step 1: Create a project with several dependencies

```bash
mkdir lab16-cache && cd lab16-cache
mkdir src
echo "console.log('hello')" > src/index.js
cat > package.json << 'EOF'
{
  "name": "lab16-cache",
  "version": "1.0.0",
  "dependencies": {
    "express": "^4.19.2",
    "lodash": "^4.17.21",
    "axios": "^1.6.8",
    "moment": "^2.30.1"
  }
}
EOF
npm install --package-lock-only 2>/dev/null || echo '{}' > package-lock.json
```

### Step 2: Dockerfile WITHOUT cache mount

```bash
cat > Dockerfile.nocache << 'EOF'
# syntax=docker/dockerfile:1
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY src ./src
CMD ["node", "src/index.js"]
EOF
```

### Step 3: Dockerfile WITH cache mount

```bash
cat > Dockerfile.cache << 'EOF'
# syntax=docker/dockerfile:1
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm install
COPY src ./src
CMD ["node", "src/index.js"]
EOF
```

### Step 4: First build of each (cold cache)

```bash
echo "=== No cache mount, first build ==="
docker builder prune -af   # start clean
time docker build -f Dockerfile.nocache -t lab16:nocache .

docker builder prune -af
echo "=== With cache mount, first build ==="
time docker build -f Dockerfile.cache -t lab16:cache .
```

### Step 5: Simulate a dependency change (invalidates layer cache, NOT mount cache)

```bash
# Add a new dependency
sed -i 's/"moment": "\^2.30.1"/"moment": "^2.30.1", "uuid": "^9.0.1"/' package.json
npm install --package-lock-only 2>/dev/null || true
```

### Step 6: Rebuild both — observe time difference

```bash
echo "=== No cache mount, after dependency change ==="
time docker build -f Dockerfile.nocache -t lab16:nocache .

echo "=== With cache mount, after dependency change ==="
time docker build -f Dockerfile.cache -t lab16:cache .
```

### Step 7: Inspect layer sizes

```bash
docker history lab16:cache
docker history lab16:nocache
docker images lab16 --format "table {{.Tag}}\t{{.Size}}"
```

## Expected Output

- Step 4: similar times on first build (both download fresh)
- Step 6: the cache-mount version is noticeably faster — npm reuses downloaded packages from the persistent cache mount even though the layer itself must rebuild (new dependency = new `package.json` hash)
- Step 7: final image sizes are similar (the cache mount contents are NOT included in the final image — only used during build)

## Verification Checklist

- [ ] Both Dockerfiles build successfully
- [ ] Cache-mount version's "after dependency change" rebuild is faster than the non-cache version
- [ ] `docker history` confirms final image sizes are comparable (cache mount doesn't bloat the image)
- [ ] Explain in your own words: why does the cache mount help even though the `RUN npm install` LAYER still has to re-execute?

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `# syntax=docker/dockerfile:1` ignored | Very old Docker version without BuildKit | Update Docker, or set `DOCKER_BUILDKIT=1` explicitly before the build command |
| No noticeable time difference | Network is fast enough that download time isn't the bottleneck, or `npm install` itself (linking/scripts) dominates | Try with more/larger dependencies, or test on a slower connection |
| `docker builder prune -af` removes too much | This clears ALL build cache, including for other projects | Use sparingly — fine for this isolated lab |

## Cleanup

```bash
docker rmi lab16:nocache lab16:cache
docker builder prune -af
cd .. && rm -rf lab16-cache
```
