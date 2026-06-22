# Security Checklist Cheatsheet

## Image build

- [ ] Pin base image to a specific digest or version tag (`node:18.19.0-alpine`, not `node:latest`)
- [ ] Use minimal base images (`alpine`, `slim`, or `distroless`) to reduce attack surface
- [ ] Multi-stage build so dev dependencies/build tools never reach the final image
- [ ] `.dockerignore` excludes `.env`, `.git`, credentials, and any secret material
- [ ] No secrets in `ENV`, `ARG`, or `RUN` instructions (use `--mount=type=secret` for build-time secrets)
- [ ] `RUN` commands clean up package manager caches (`apt-get clean`, `rm -rf /var/lib/apt/lists/*`)

## Runtime

- [ ] `USER` set to a non-root user (`USER appuser`, not root/UID 0)
- [ ] `--cap-drop ALL` then `--cap-add` only what's strictly needed (e.g., `NET_BIND_SERVICE`)
- [ ] `--read-only` root filesystem with `--tmpfs /tmp` for any writable scratch space
- [ ] `--security-opt no-new-privileges:true`
- [ ] `mem_limit` / `cpus` set to prevent a single container from starving the host
- [ ] `restart` policy set appropriately (`unless-stopped`, not unbounded `always` masking crash loops)
- [ ] Docker socket (`/var/run/docker.sock`) NEVER mounted into application containers

## Secrets

- [ ] No secrets baked into image layers (check with `docker history` — even deleted-in-a-later-layer secrets remain in earlier layers)
- [ ] Secrets injected at runtime: env vars from a secrets manager, Docker secrets, or mounted files with restrictive permissions
- [ ] `.env` files in `.gitignore` and `.dockerignore`
- [ ] Production secrets in AWS Secrets Manager / Parameter Store / Vault — not in task definitions or Compose files in plaintext
- [ ] Secret rotation plan exists for database credentials and API keys

## Networking

- [ ] Databases on `internal: true` networks — no direct internet egress/ingress
- [ ] Only the minimum necessary ports published (`-p`) to the host
- [ ] Network segmentation: frontend-facing services and internal services on separate networks
- [ ] TLS termination configured at the load balancer/ingress, not skipped "for now"

## Scanning and supply chain

- [ ] Image vulnerability scanning in CI (Trivy, Docker Scout, Snyk) with a CRITICAL severity gate
- [ ] `.trivyignore` (or equivalent) entries are documented with justification and a tracking ticket
- [ ] SBOM (Software Bill of Materials) generated for production images
- [ ] Dependency lockfiles (`package-lock.json`) committed and `npm ci` used (not `npm install`) in builds

## Quick commands

```bash
# Check what user a container runs as
docker inspect <image> --format '{{.Config.User}}'

# Scan an image with Trivy
trivy image myapp:latest
trivy image --severity CRITICAL --exit-code 1 myapp:latest

# Generate an SBOM
docker sbom myapp:latest
# or
trivy image --format cyclonedx --output sbom.json myapp:latest

# Check capabilities of a running container
docker inspect <container> --format '{{.HostConfig.CapAdd}} {{.HostConfig.CapDrop}}'

# Verify read-only root filesystem
docker inspect <container> --format '{{.HostConfig.ReadonlyRootfs}}'
```

## Hardened `docker run` example

```bash
docker run -d \
  --name api \
  --user 1000:1000 \
  --read-only \
  --tmpfs /tmp:size=64m \
  --cap-drop ALL \
  --cap-add NET_BIND_SERVICE \
  --security-opt no-new-privileges:true \
  --memory=512m --cpus=1 \
  --restart unless-stopped \
  -p 3000:3000 \
  --env-file .env.production \
  myapp:1.4.2
```

## Common mistakes

- Treating "it's behind a VPN" as a substitute for in-container hardening.
- Mounting `docker.sock` into a container "just for this one debugging task" and forgetting to remove it.
- Scanning images in CI but not gating the pipeline on results (scan theater).
- Rebuilding `latest` and assuming the running container picks up the fix automatically (it doesn't — you must redeploy).
