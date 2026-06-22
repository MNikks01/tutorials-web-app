# Dockerfile Reference Cheatsheet

## Core instructions

| Instruction | Purpose | Notes |
|---|---|---|
| `FROM <image>[:tag] [AS name]` | Base image, optionally name a build stage | First instruction (after optional `ARG`) |
| `WORKDIR /app` | Set working directory for subsequent instructions | Creates dir if missing |
| `COPY src dest` | Copy files from build context into image | Prefer over `ADD` unless you need its extra features |
| `ADD src dest` | Like `COPY`, plus auto-extracts tarballs and supports URLs | Avoid unless you need those features (less predictable) |
| `RUN command` | Execute a command, creates a new layer | Chain with `&&` to minimize layers |
| `ENV KEY=value` | Set environment variable (persists in image and containers) | |
| `ARG KEY=default` | Build-time variable (NOT in final image/runtime) | Use for build-time config, not secrets |
| `EXPOSE port` | Documents which port the app listens on | Does NOT publish the port — `-p` does that |
| `VOLUME /data` | Declares a mount point | Anonymous volume created if none specified at runtime |
| `USER appuser` | Set user for subsequent instructions and runtime | Always set a non-root user for production |
| `CMD ["executable","arg"]` | Default command for the container | Overridden by `docker run` arguments |
| `ENTRYPOINT ["executable"]` | Fixed entry command | `CMD` becomes default args to `ENTRYPOINT` when both used |
| `LABEL key=value` | Metadata | |
| `HEALTHCHECK --interval=30s CMD curl -f http://localhost/health || exit 1` | Container-level health check | |
| `ONBUILD <instruction>` | Trigger for child images | Rarely needed |
| `STOPSIGNAL SIGTERM` | Signal sent on `docker stop` | |
| `SHELL ["/bin/bash","-c"]` | Change default shell for `RUN` | |

## CMD vs ENTRYPOINT

```dockerfile
# CMD only — fully overridable
CMD ["node", "server.js"]
# docker run myapp ls   -> runs "ls" instead

# ENTRYPOINT only — args appended
ENTRYPOINT ["node", "server.js"]
# docker run myapp --port=4000 -> runs "node server.js --port=4000"

# Combined — CMD provides default args to ENTRYPOINT
ENTRYPOINT ["node"]
CMD ["server.js"]
# docker run myapp other.js -> runs "node other.js"
```

## Multi-stage build pattern (Node.js)

```dockerfile
# ---- deps stage ----
FROM node:18-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- build stage ----
FROM node:18-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# ---- production stage ----
FROM node:18-alpine AS production
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY package.json ./
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "require('http').get('http://localhost:3000/health',r=>process.exit(r.statusCode===200?0:1))"
CMD ["node", "dist/server.js"]
```

## Layer caching rules

1. Order instructions from least-to-most frequently changing.
2. Copy dependency manifests (`package.json`, `package-lock.json`) and install BEFORE copying source code.
3. A changed instruction invalidates its layer AND every layer after it.
4. Use `.dockerignore` to keep `node_modules`, `.git`, build artifacts, and secrets out of the build context.

## .dockerignore essentials

```
node_modules
npm-debug.log
.git
.gitignore
.env
.env.*
dist
coverage
*.md
.dockerignore
Dockerfile*
```

## BuildKit syntax (cache & secret mounts)

```dockerfile
# syntax=docker/dockerfile:1

# Persistent npm cache across builds (not part of final image)
RUN --mount=type=cache,target=/root/.npm \
    npm ci

# Inject a secret at build time without baking it into a layer
RUN --mount=type=secret,id=npm_token \
    NPM_TOKEN=$(cat /run/secrets/npm_token) npm ci
```

```bash
# Build with a secret
DOCKER_BUILDKIT=1 docker build --secret id=npm_token,src=$HOME/.npm_token -t myapp .
```

## Common mistakes

- Running as root (no `USER` instruction).
- Using `node:latest` / `ubuntu:latest` (unpinned, non-reproducible).
- `COPY . .` before `npm install` — busts cache on every source change.
- Missing `.dockerignore` — bloats build context, may leak `.env` into image.
- `ADD` for local files when `COPY` would do.
- Installing dev dependencies in the production image.
- No `HEALTHCHECK` — orchestrators can't detect app-level failures.
