# Lab 03 (Advanced) — React Frontend Multi-Stage Build Served by nginx

## Objectives

- Build a React app's static assets in one stage
- Serve them with nginx in a minimal final stage
- Analyze final image composition (zero Node.js in production image)

## Steps

### Step 1: Create a minimal React-like app (no full CRA needed for this lab)

```bash
mkdir react-multistage-lab && cd react-multistage-lab
cat > package.json << 'EOF'
{
  "name": "react-multistage-lab",
  "version": "1.0.0",
  "scripts": {
    "build": "mkdir -p dist && cp -r public/* dist/ && echo 'Build complete'"
  }
}
EOF
mkdir public
cat > public/index.html << 'EOF'
<!DOCTYPE html>
<html>
<head><title>Multi-Stage React Lab</title></head>
<body><h1>Hello from a multi-stage build!</h1></body>
</html>
EOF
```

(This simulates `npm run build` producing a `dist/` folder of static files — in a real project this would be `vite build` or `react-scripts build`, with `npm ci` run first.)

### Step 2: Multi-stage Dockerfile

```bash
cat > Dockerfile << 'EOF'
# ---- Stage 1: build static assets ----
FROM node:18-alpine AS builder
WORKDIR /app
COPY package.json ./
COPY public ./public
RUN npm run build

# ---- Stage 2: serve with nginx ----
FROM nginx:alpine
COPY --from=builder /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
EOF
docker build -t react-multistage-lab:1.0 .
```

### Step 3: Run and verify

```bash
docker run -d --name react-app -p 8081:80 react-multistage-lab:1.0
curl localhost:8081
```

### Step 4: Inspect final image — confirm no Node.js

```bash
docker images | grep react-multistage-lab
docker run --rm react-multistage-lab:1.0 sh -c "which node || echo 'node NOT present (correct)'"
docker run --rm react-multistage-lab:1.0 sh -c "ls /usr/share/nginx/html"
```

### Step 5: Compare to a hypothetical single-stage equivalent

```bash
cat > Dockerfile.naive << 'EOF'
FROM node:18
WORKDIR /app
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npx", "serve", "dist"]
EOF
docker build -t react-multistage-lab:naive -f Dockerfile.naive .
docker images | grep react-multistage-lab
```

## Expected Output

- Step 3: `curl` returns the HTML containing "Hello from a multi-stage build!"
- Step 4: `node` not present in final image; `/usr/share/nginx/html` contains `index.html`
- Step 5: `naive` image (~1GB, full Node + source + node_modules) vs `1.0` (nginx:alpine + static files, ~40-50MB)

## Verification Checklist

- [ ] Final image serves the static page via nginx
- [ ] Final image contains no Node.js runtime at all
- [ ] Final image size is dramatically smaller than the naive Node-based equivalent
- [ ] Understand: this pattern (build stage with Node, final stage with nginx) is THE standard pattern for React/Vue/Angular production images

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `curl` returns nginx default page, not your HTML | `COPY --from=builder /app/dist` path doesn't match where `npm run build` output files | Verify `dist/` contains `index.html` after Step 1's build script runs (`docker run --rm ... ls dist` during builder stage debugging) |
| 403 Forbidden from nginx | Permissions issue or empty `dist/` | Confirm `public/index.html` exists before build |

## Cleanup

```bash
docker rm -f react-app
cd .. && rm -rf react-multistage-lab
```

## Why This Matters

This is exactly the pattern used for the React half of your MERN app (Module 13) — the React build stage never ships to production; only static assets + nginx do. Combined with the Express/TypeScript multi-stage pattern from Lab 02, you now have the building blocks for a full production MERN Compose stack.
