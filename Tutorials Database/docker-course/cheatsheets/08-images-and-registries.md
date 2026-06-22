# Images and Registries Cheatsheet

## Tagging strategy

| Tag pattern | Purpose | Example |
|---|---|---|
| Git SHA | Full traceability — every image maps to one commit | `myapp:a1b2c3d` |
| Branch name | "Latest from this branch" during development | `myapp:feature-login` |
| `latest` | Convenience for tools/dashboards — NOT for deployment | `myapp:latest` |
| Semver | Releases, human-readable changelogs | `myapp:1.4.2` |
| Digest | Cryptographically immutable — strongest guarantee | `myapp@sha256:abcd...` |

**Rule:** deployments reference SHA, semver, or digest tags — never `latest`.

## Registries comparison

| Registry | Best for | Notes |
|---|---|---|
| Docker Hub | Public images, small teams | Pull-rate limits on free tier |
| Amazon ECR | AWS workloads | IAM-based auth, no separate credentials needed for ECS/EKS |
| GitHub Container Registry (ghcr.io) | GitHub Actions-based CI | Uses `GITHUB_TOKEN`, tied to repo permissions |

## Login / push / pull

```bash
docker login                                   # Docker Hub
docker login ghcr.io -u <user> -p <token>      # GHCR

# ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

docker tag myapp:latest <registry>/myapp:1.4.2
docker push <registry>/myapp:1.4.2
docker pull <registry>/myapp:1.4.2
```

## Inspecting images

```bash
docker history myapp:latest                    # layer-by-layer size/commands
docker inspect myapp:latest                    # full metadata, env, entrypoint, etc.
dive myapp:latest                              # interactive layer explorer (separate tool)

# Compare image sizes
docker images myapp --format "table {{.Tag}}\t{{.Size}}"

# Find what changed between two image versions
docker inspect myapp:1.4.1 --format '{{.Config.Env}}'
docker inspect myapp:1.4.2 --format '{{.Config.Env}}'
```

## Reducing image size (Node.js)

- Use `node:18-alpine` or `node:18-slim` instead of `node:18`
- Multi-stage build: install/build in one stage, copy only `dist/` + `node_modules` (production only) to final stage
- `npm ci --omit=dev` for production dependencies only
- Remove build tools (`gcc`, `make`, etc.) from the final stage
- `.dockerignore` to avoid copying `node_modules`, `.git`, test files

## ECR-specific

```bash
aws ecr create-repository --repository-name myapp
aws ecr describe-repositories
aws ecr list-images --repository-name myapp
aws ecr batch-delete-image --repository-name myapp --image-ids imageTag=old-tag

# Lifecycle policy (auto-expire untagged images)
aws ecr put-lifecycle-policy --repository-name myapp --lifecycle-policy-text file://policy.json
```

## Common mistakes

- Deploying `myapp:latest` and being unable to answer "what's actually running in prod?"
- Re-tagging the same image multiple times without realizing `latest` now points elsewhere.
- Not cleaning up old ECR images — storage costs accumulate.
- Pulling unpinned base images in CI, causing "worked yesterday, fails today."
