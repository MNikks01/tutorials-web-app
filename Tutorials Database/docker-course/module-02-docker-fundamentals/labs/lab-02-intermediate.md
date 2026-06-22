# Lab 02 (Intermediate) — Run an Express App in a Container (No Dockerfile Yet)

## Objectives

- Run an existing Node/Express app inside a container using bind mounts
- Understand `-v`, `-w`, `-p` flags
- Experience live-reload development inside a container

## Prerequisites

- A simple Express app. If you don't have one, create it:

```bash
mkdir express-demo && cd express-demo
cat > package.json << 'EOF'
{
  "name": "express-demo",
  "version": "1.0.0",
  "main": "index.js",
  "scripts": { "start": "node index.js", "dev": "nodemon index.js" },
  "dependencies": { "express": "^4.19.2" },
  "devDependencies": { "nodemon": "^3.1.0" }
}
EOF
cat > index.js << 'EOF'
const express = require('express');
const app = express();
app.get('/', (req, res) => res.json({ message: 'Hello from inside Docker!', pid: process.pid }));
app.listen(3000, () => console.log('Listening on port 3000'));
EOF
```

## Steps

### Step 1: Install dependencies inside a container (don't pollute host with node_modules)

```bash
docker run --rm -v "$(pwd)":/app -w /app node:18-alpine npm install
```

### Step 2: Run the app with the port mapped

```bash
docker run -it --rm \
  -v "$(pwd)":/app \
  -w /app \
  -p 3000:3000 \
  node:18-alpine \
  node index.js
```

### Step 3: Test it

In another terminal:

```bash
curl http://localhost:3000
```

### Step 4: Live-reload with nodemon

Stop the previous container (Ctrl+C), then:

```bash
docker run -it --rm \
  -v "$(pwd)":/app \
  -w /app \
  -p 3000:3000 \
  node:18-alpine \
  npx nodemon index.js
```

Edit `index.js` (change the message), save, and watch the container auto-restart the app.

### Step 5: Inspect the PID inside vs outside

```bash
curl http://localhost:3000   # note the "pid" value
docker exec <container_id> ps aux
```

## Expected Output

- `npm install` creates `node_modules` on your host (because of the bind mount)
- `curl http://localhost:3000` returns `{"message":"Hello from inside Docker!","pid": <some number>}`
- After editing `index.js`, nodemon restarts the app automatically and the message updates on next `curl`
- `ps aux` inside the container shows `node` as a low-numbered PID (e.g., PID 1 or close)

## Verification Checklist

- [ ] `node_modules` appears on host filesystem after Step 1
- [ ] App responds on `localhost:3000`
- [ ] Editing source code updates the running app without rebuilding the image
- [ ] PID inside container is low (1–10), unrelated to host PIDs

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `EADDRINUSE` | Port 3000 already used on host | Map a different port: `-p 3001:3000` |
| Changes not reflected | Bind mount path wrong, or editing wrong file | Confirm `$(pwd)` matches your project directory |
| `npm install` permission errors on host files | Container runs as root, creates root-owned `node_modules` | Use `--user $(id -u):$(id -g)` on Linux, or `node:18-alpine` images that default to non-root for `npm` steps |
