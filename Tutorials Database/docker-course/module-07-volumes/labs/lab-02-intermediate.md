# Lab 02 (Intermediate) — Bind Mounts for Development + Read-Only Config

## Objectives

- Use bind mounts for live-reload development
- Mount a read-only configuration file into a container
- Understand `:ro` enforcement

## Steps

### Step 1: Live-reload Express setup (recap with focus on bind mount semantics)

```bash
mkdir bind-lab && cd bind-lab
cat > package.json << 'EOF'
{ "name": "bind-lab", "version": "1.0.0", "main": "server.js",
  "dependencies": { "express": "^4.19.2" } }
EOF
cat > server.js << 'EOF'
const express = require('express');
const fs = require('fs');
const app = express();
app.get('/', (req, res) => {
  const config = JSON.parse(fs.readFileSync('/app/config.json', 'utf-8'));
  res.json({ message: 'Bind mount lab', config });
});
app.listen(3000, () => console.log('Listening on 3000'));
EOF
cat > config.json << 'EOF'
{ "feature_flag": false, "version": 1 }
EOF
docker run --rm -v "$(pwd)":/app -w /app node:18-alpine npm install
```

### Step 2: Run with source AND config bind-mounted

```bash
docker run -d --name bind-app \
  -v "$(pwd)":/app \
  -v "$(pwd)/config.json":/app/config.json:ro \
  -w /app -p 3000:3000 \
  node:18-alpine node server.js
curl localhost:3000
```

### Step 3: Edit config.json on the host (live update)

```bash
cat > config.json << 'EOF'
{ "feature_flag": true, "version": 2 }
EOF
curl localhost:3000
```

(Note: for the change to be picked up, the app would need to re-read the file per request — which it does in this example — demonstrating live config without rebuilding the image.)

### Step 4: Try to write to the read-only mount from inside the container

```bash
docker exec bind-app sh -c "echo 'hacked' > /app/config.json"
```

**Expected:** `Read-only file system` error.

### Step 5: Confirm the host file is unaffected

```bash
cat config.json
```

## Expected Output

- Step 2: `curl` returns `{"message":"Bind mount lab","config":{"feature_flag":false,"version":1}}`
- Step 3: `curl` returns updated config (`feature_flag: true, version: 2`) without restarting the container
- Step 4: write attempt fails with a read-only filesystem error
- Step 5: `config.json` on host remains as you wrote it (not "hacked")

## Verification Checklist

- [ ] App reflects host file changes without container restart
- [ ] Read-only mount blocks writes from inside the container
- [ ] Host file remains unmodified after the failed write attempt

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Config changes not reflected | App caches config at startup instead of reading per request | Confirm `server.js` reads the file inside the request handler, as shown |
| `:ro` not enforced (write succeeds) | Mounted the directory instead of the file, or typo in flag | Double check `-v "$(pwd)/config.json":/app/config.json:ro` exact syntax |

## Cleanup

```bash
docker rm -f bind-app
```
