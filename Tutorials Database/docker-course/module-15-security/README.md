# Module 15 — Security

## Folder Structure

```
module-15-security/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

This module consolidates and deepens the security practices touched on throughout the course: running as non-root, image scanning, secrets management, capability dropping, read-only filesystems, network isolation, and supply chain security (verifying base images, signing).

---

## 2. Why This Topic Exists

Containers share the host kernel — a container escape can compromise the host. Misconfigured containers (root user, excessive capabilities, exposed Docker socket) are a leading cause of container security incidents. "It builds and runs" is not "it's safe to run in production."

---

## 3. Problem It Solves

- "How do I make sure my containers can't be used to compromise the host?"
- "My image has known CVEs — how do I find and fix them?"
- "What's the actual blast radius if an attacker compromises my running container?"

---

## 4. Internal Architecture — The Container Security Boundary

```mermaid
graph TB
    subgraph Host
        Kernel[Linux Kernel - shared]
        subgraph "Container A (compromised)"
            ProcA[App Process - root?]
        end
        subgraph "Container B"
            ProcB[App Process]
        end
    end
    ProcA -.->|"if root + no capability drop +<br/>no seccomp/AppArmor"| Kernel
    Kernel -.->|"kernel vuln = escape"| Host
```

Containers are **not** VMs — isolation comes from Linux namespaces (PID, network, mount, etc.), cgroups (resource limits), and capabilities/seccomp/AppArmor (restricting what syscalls/operations are allowed). Each of these layers can be hardened or weakened by configuration.

---

## 5. Running as Non-Root (Recap + Depth)

```dockerfile
# Option 1: use an image with a built-in non-root user (node, postgres, etc.)
FROM node:18-alpine
USER node

# Option 2: create your own
FROM alpine
RUN addgroup -S app && adduser -S app -G app
USER app
```

```bash
# Verify
docker run --rm myimage whoami
docker inspect myimage --format '{{.Config.User}}'

# Even running as non-root, you can still verify what UID is actually used:
docker run --rm myimage id
```

**Defense in depth — `--user` flag overrides at runtime too:**
```bash
docker run --user 1000:1000 myimage
```

---

## 6. Dropping Capabilities

Linux capabilities break root's power into discrete pieces (`CAP_NET_BIND_SERVICE`, `CAP_SYS_ADMIN`, etc.). Docker grants a default subset; most apps need none of them.

```bash
# Drop ALL capabilities, add back only what's needed
docker run --cap-drop ALL --cap-add NET_BIND_SERVICE myimage

# Compose
```
```yaml
services:
  api:
    cap_drop:
      - ALL
    cap_add:
      - NET_BIND_SERVICE   # only if binding to port < 1024
```

---

## 7. Read-Only Root Filesystem

```bash
docker run --read-only --tmpfs /tmp myimage
```

```yaml
services:
  api:
    read_only: true
    tmpfs:
      - /tmp
```

Forces any writes (other than to explicitly mounted writable paths like `/tmp` or volumes) to fail — limits an attacker's ability to drop tools/persist changes, and catches apps that unexpectedly write to their own filesystem (a code smell).

---

## 8. The Docker Socket — Handle With Extreme Care

```bash
# NEVER do this casually:
docker run -v /var/run/docker.sock:/var/run/docker.sock myimage
```

Mounting the Docker socket into a container gives that container **root-equivalent control over the host** — it can create privileged containers, mount the host filesystem, etc. Only do this for trusted tooling (e.g., CI runners, monitoring agents) with full awareness of the implications. This is one of the most common "tutorial says do this for convenience" patterns that becomes a critical vulnerability in production.

---

## 9. Image Scanning

```bash
# Docker Scout (built into Docker Desktop/CLI)
docker scout cves myimage:latest
docker scout quickview myimage:latest

# Trivy (popular open-source scanner)
trivy image myimage:latest
trivy image --severity HIGH,CRITICAL myimage:latest
```

```mermaid
graph LR
    Build[docker build] --> Scan{Scan image}
    Scan -->|Critical CVEs found| Fail[Fail CI pipeline]
    Scan -->|Clean / acceptable| Push[Push to registry]
```

**CI integration pattern**: scan after build, before push — fail the pipeline on CRITICAL/HIGH severity findings (Module 18 covers wiring this into GitHub Actions).

---

## 10. Secrets Management (Recap + More Patterns)

| Anti-pattern | Why it's bad | Better |
|---|---|---|
| `ENV API_KEY=secret123` in Dockerfile | Baked into image layers permanently, visible via `docker history` | Inject at runtime via env var or secret |
| `ARG` for secrets | Visible in `docker history` unless using `--secret` mount (BuildKit) | `RUN --mount=type=secret` (BuildKit) |
| Secrets in `docker-compose.yml` `environment:` | Visible via `docker inspect`, process environment | Docker secrets (file-based, Module 09/13) |

**BuildKit secret mount (build-time secrets that don't end up in the image):**
```dockerfile
# syntax=docker/dockerfile:1
RUN --mount=type=secret,id=npmrc,target=/root/.npmrc npm install
```
```bash
docker build --secret id=npmrc,src=$HOME/.npmrc .
```

---

## 11. Supply Chain Security

- **Pin base image versions** with digests, not just tags: `FROM node:18-alpine@sha256:abc123...`
- **Use minimal/distroless base images** to reduce attack surface (fewer packages = fewer potential CVEs)
- **Verify image signatures**: Docker Content Trust (`DOCKER_CONTENT_TRUST=1`), Sigstore/cosign for signing and verification
- **Avoid `:latest` in production** (Module 10) — both for reproducibility and because you can't audit "latest" before it changes underneath you

```bash
# Generate SBOM (Software Bill of Materials) for an image
docker sbom myimage:latest
```

---

## 12. Network Security Recap

From Module 08: don't publish ports unnecessarily, isolate networks (frontend-net/backend-net), don't expose `/metrics` or admin endpoints publicly. Add: use `internal: true` for networks that should have zero external connectivity:

```yaml
networks:
  backend-net:
    internal: true   # containers on this network cannot reach the internet at all
```

---

## 13. Real-World Use Cases

- A compromised npm dependency with a `postinstall` script that exfiltrates env vars — mitigated by: secrets via files (not env vars), `npm ci` with lockfiles, dependency scanning
- An attacker who gains code execution in a container with the Docker socket mounted can trivially escape to host root — this is a recurring root cause in cloud breach reports

---

## 14. Production Use Cases

- Many compliance frameworks (SOC2, PCI-DSS) require: image scanning in CI, non-root containers, no privileged containers, secrets not in environment variables — all covered in this module
- AWS ECR has built-in image scanning (Module 10) — integrate as a gate before ECS/EKS deployment

---

## 15. Common Mistakes

1. Running everything as root "because it's just a container"
2. Mounting the Docker socket for "convenience" (e.g., a dashboard tool) without understanding the privilege escalation
3. Ignoring `docker scout`/`trivy` findings or not running them at all
4. `:latest` tags in production manifests — no audit trail of what's actually running
5. Putting secrets in `ENV`/build `ARG` without `--mount=type=secret`
6. Granting `--privileged` to "fix" a permission error instead of identifying the actual missing capability

---

## 16. Best Practices

- Non-root by default; drop all capabilities, add back only what's needed
- `read_only: true` root filesystem wherever the app allows
- Scan images in CI; fail on critical/high CVEs
- Pin image digests for production deployments
- Secrets via files/Docker secrets/cloud secret managers, never `ENV`
- `internal: true` networks for backend tiers with no internet need
- Never mount the Docker socket into application containers

---

## 17. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Harden a container: non-root, dropped capabilities, read-only filesystem
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Scan images with Trivy, fix found vulnerabilities
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Full security audit and hardening of the Module 13 MERN stack

---

## Assignments

1. Take any image from a previous module and run `trivy image` against it. Document the findings and what you'd do to fix the top 3.
2. Add `cap_drop: [ALL]` and `read_only: true` to the Module 13 `api` service. Identify and fix anything that breaks (e.g., does it need `/tmp` writable?).
3. Demonstrate (in a sandbox) why mounting `/var/run/docker.sock` is dangerous: from inside a container with the socket mounted, run `docker run --privileged ...` to start a new container on the host.
4. Replace a `:latest` tag in any Compose file from this course with a pinned digest, and explain how you obtained the digest.

---

## Interview Questions

**Q1: Why is running a container as root a security risk if containers are already isolated?**
> Container isolation (namespaces, cgroups) is strong but not absolute — kernel vulnerabilities, misconfigurations, or mounted resources (like the Docker socket or host paths) can allow a root process inside a container to affect the host. Running as non-root is defense-in-depth: even if an attacker achieves code execution, they're constrained to a low-privilege user, limiting what they can do even if they escape some isolation layer.

**Q2: What's the difference between `--cap-drop ALL --cap-add NET_BIND_SERVICE` and just running as root?**
> Root has all Linux capabilities (~40 distinct privileges: raw sockets, mounting filesystems, changing ownership, etc.). `--cap-drop ALL --cap-add NET_BIND_SERVICE` grants only the single capability needed (binding to ports <1024) while removing everything else — drastically reducing what a compromised process can do, even if it's nominally running as UID 0.

**Q3: Why is mounting the Docker socket into a container considered equivalent to giving it root on the host?**
> The Docker daemon runs as root and the socket is its control API. A container with socket access can ask the daemon to start a new container with `--privileged` and a host filesystem bind mount (e.g., `-v /:/host`), then chroot into `/host` — giving full root access to the host filesystem and beyond. The container itself doesn't need elevated privileges; it just needs to talk to a daemon that does.

**Q4: How would you integrate image scanning into a CI/CD pipeline, and what should happen on a failed scan?**
> After `docker build`, run `trivy image --severity HIGH,CRITICAL --exit-code 1 myimage:tag`. A non-zero exit code fails the CI job before the image is pushed to a registry, preventing vulnerable images from being deployable. Lower-severity findings might be logged/tracked without failing the build, depending on policy.

**Q5: What does `read_only: true` protect against, and what commonly breaks when you enable it?**
> It prevents any process in the container from writing to the container's filesystem (image layers + writable layer), so malware/attackers can't drop files, modify binaries, or persist changes. Commonly breaks: apps that write temp files (`/tmp`), logs to local files, or cache directories (`npm`, `pip` caches) — fix by mounting `tmpfs` for `/tmp` or specific writable paths the app legitimately needs.

---

## Advanced Concepts

- **seccomp profiles**: restrict which syscalls a container can make (Docker's default profile already blocks ~44 dangerous syscalls); custom profiles can restrict further
- **AppArmor/SELinux**: mandatory access control systems that can confine containers beyond the default Docker profile
- **gVisor/Kata Containers**: alternative container runtimes providing stronger isolation (user-space kernel or lightweight VMs) for untrusted workloads
- **Falco**: runtime security monitoring — detects anomalous behavior in running containers (e.g., unexpected shell spawned in a container)

---

## Summary

- Container security = Linux primitives (namespaces, cgroups, capabilities) configured correctly, not "magic isolation"
- Non-root, dropped capabilities, read-only filesystems, and no Docker socket mounting are baseline hardening
- Scan images continuously; pin digests; manage secrets via files, never env vars or image layers
- This module's checklist should be applied to every image built in this course

**Next:** [Module 16 — Performance Optimization](../module-16-performance-optimization/README.md) — image size, build speed, runtime efficiency.
