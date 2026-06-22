# Module 10 — Container Registries

## Folder Structure

```
module-10-container-registries/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

A registry stores and distributes container images. This module covers Docker Hub, AWS ECR, private registries, and the tagging/versioning strategies that matter for production CI/CD pipelines (which Module 18 builds on directly).

---

## 2. Why This Topic Exists

`docker run nginx` works because `nginx` resolves to `docker.io/library/nginx:latest` and Docker pulls it from Docker Hub. In production, you build your own images and need somewhere to store and version them so they can be pulled by deployment targets (EC2, ECS, Kubernetes nodes) — that's a registry.

---

## 3. Problem It Solves

- "How does my CI pipeline get the image onto the production server?" → push to a registry, pull on the server
- "How do I keep my proprietary code's image private?" → private registry (ECR, private Docker Hub repo, GitHub Container Registry)
- "How do I know which image version is running?" → tagging strategy (semantic versions, git SHAs, digests)

---

## 4. Internal Architecture

```mermaid
graph LR
    Dev[Developer / CI] -->|docker push| Registry[(Container Registry)]
    Registry -->|stores| Manifest[Image Manifest + Layers<br/>content-addressable]
    Prod[Production Host / K8s Node] -->|docker pull| Registry
```

Recall Module 04: an image is a manifest referencing content-addressable layer blobs. `docker push` uploads any layers the registry doesn't already have (deduplication via SHA256 digests) plus the manifest. `docker pull` does the reverse.

---

## 5. Docker Hub

The default public registry (`docker.io`).

```bash
docker login
docker tag myapp:1.0 myusername/myapp:1.0
docker push myusername/myapp:1.0
docker pull myusername/myapp:1.0
```

- Free tier: unlimited public repos, limited private repos, and **rate limits** on anonymous/free pulls (relevant for CI — hitting Docker Hub rate limits is a common production issue)
- Official images (`nginx`, `node`, `mongo`) live under `library/` namespace

---

## 6. AWS Elastic Container Registry (ECR)

Private registry integrated with AWS IAM, ECS, EKS.

```bash
# Authenticate (credential helper)
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

# Create a repository
aws ecr create-repository --repository-name myapp --region us-east-1

# Tag and push
docker tag myapp:1.0 <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0
```

**Key ECR features:**
- IAM-based access control (no separate registry credentials to manage)
- Image scanning on push (vulnerability scanning, Module 15)
- Lifecycle policies (auto-expire old untagged images)
- Private by default

---

## 7. Other Registries

| Registry | Notes |
|---|---|
| GitHub Container Registry (ghcr.io) | Tightly integrated with GitHub Actions, good for open source + private repos tied to a GitHub org |
| GitLab Container Registry | Built into GitLab CI/CD |
| Self-hosted (`registry:2` image) | Run your own registry — useful for air-gapped environments |
| Google Artifact Registry / Azure Container Registry | Cloud-native equivalents to ECR for GCP/Azure |

### Self-hosted registry example

```bash
docker run -d -p 5000:5000 --name registry registry:2
docker tag myapp:1.0 localhost:5000/myapp:1.0
docker push localhost:5000/myapp:1.0
docker pull localhost:5000/myapp:1.0
```

---

## 8. Tagging Strategies

| Strategy | Example | Use Case |
|---|---|---|
| `latest` | `myapp:latest` | Convenience only — **never rely on this in production** (mutable, ambiguous) |
| Semantic version | `myapp:1.4.2` | Releases — predictable, human-readable |
| Git SHA | `myapp:a1b2c3d` | CI builds — exact traceability to source commit |
| Branch/environment | `myapp:staging`, `myapp:main` | Environment-specific deployments (mutable tags, use carefully) |
| Digest pinning | `myapp@sha256:abc123...` | Immutable reference — guarantees byte-identical image (Module 04) |

**Production pattern:** CI builds and tags with both the git SHA (immutable, traceable) and updates a mutable environment tag (`staging`, `prod`) to point to it. Deployments reference the SHA tag or digest for reproducibility.

```bash
docker build -t myapp:a1b2c3d -t myapp:staging .
docker push myapp:a1b2c3d
docker push myapp:staging
```

---

## 9. `docker pull`/`push`/`tag` Deep Dive (recap + registry context)

```bash
docker tag <source-image> <registry>/<namespace>/<repo>:<tag>
docker push <registry>/<namespace>/<repo>:<tag>
docker pull <registry>/<namespace>/<repo>:<tag>
docker pull <registry>/<namespace>/<repo>@sha256:<digest>   # pull by digest
```

If `<registry>` is omitted, Docker assumes `docker.io`. ECR/GCR/ACR always require the full registry hostname.

---

## 10. Real-World Use Cases

- A team's CI pipeline builds on every push to `main`, tags with the git SHA, pushes to ECR, then updates the ECS task definition to use the new image
- Multi-arch images (Module 04) pushed as manifest lists so the same tag works on both `amd64` CI runners and `arm64` (Graviton) production instances

---

## 11. Production Use Cases

- ECR lifecycle policies automatically expire images older than N days or beyond the last N images, preventing unbounded storage costs
- Image promotion pipelines: build once, push to a "staging" repo/tag, run tests, then re-tag (not rebuild) the same digest for "production" — guarantees what's tested is what's deployed

---

## 12. Common Mistakes

1. Using `:latest` in production deployment manifests — a `docker pull` could silently fetch a different image than what was tested
2. Hitting Docker Hub anonymous pull rate limits in CI — fix by authenticating or using a pull-through cache/mirror
3. Storing registry credentials in plaintext in CI config instead of secrets management
4. Not cleaning up old images — registry storage costs grow unbounded
5. Pushing images with secrets baked into layers (Module 06's BuildKit secret mount lab is the fix)

---

## 13. Best Practices

- Tag with immutable identifiers (git SHA or digest) for deployments; use mutable tags only for human convenience
- Use IAM/OIDC-based authentication for cloud registries (no long-lived credentials in CI)
- Enable vulnerability scanning on push (ECR, Docker Hub, GHCR all support this)
- Set up lifecycle/retention policies
- Use a pull-through cache for Docker Hub images in CI to avoid rate limits

---

## 14. Security Considerations

- Private images may contain proprietary code — ensure registry access is scoped via IAM (ECR) or org permissions (Docker Hub teams, GHCR)
- Scan images for known CVEs before deployment (`docker scout`, ECR scanning, Trivy — Module 15)
- Audit who can push to production-tagged repos — a compromised CI credential that can push to `prod` tags is a major supply-chain risk

---

## 15. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Push an image to Docker Hub
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Run a self-hosted registry and explore tagging strategies
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Push to AWS ECR with IAM authentication

---

## Assignments

1. Push an image to Docker Hub under your own account, then pull it on a different tag using digest pinning (`docker pull myimage@sha256:...`).
2. Design a tagging strategy for a CI pipeline that builds on every PR and on merge to `main`. Specify exactly what tags get applied at each stage.
3. Write an ECR lifecycle policy (JSON) that keeps the last 10 tagged images and expires untagged images after 1 day.
4. Explain the security risk of `:latest` in a Kubernetes Deployment manifest, citing `imagePullPolicy` behavior.

---

## Interview Questions

**Q1: Why is `:latest` discouraged in production?**
> `:latest` is a mutable tag — it can point to different image content at different times. A production manifest referencing `:latest` could deploy a different (possibly broken or untested) image than what was validated in staging, with no record of which version is actually running.

**Q2: How does `docker push` avoid re-uploading layers that already exist in the registry?**
> Layers are content-addressable (identified by SHA256 digest). Before uploading, the client checks which layer digests the registry already has and skips those — only new/changed layers are uploaded.

**Q3: How do you authenticate Docker to AWS ECR, and why is this more secure than a static username/password?**
> `aws ecr get-login-password` uses your AWS IAM credentials (which can be short-lived, role-based, and audited) to generate a temporary registry password, piped into `docker login`. This avoids long-lived static registry credentials and ties registry access to existing IAM policies.

**Q4: What's the difference between tagging by git SHA vs by semantic version?**
> Git SHA tags give exact traceability to source code for every CI build (useful for debugging "what code is in this image"), while semantic version tags communicate intentional releases to humans/consumers. Many pipelines use both — SHA for internal CI artifacts, semver for published releases.

**Q5: What is a manifest list / multi-arch image, and why does it matter for registries?**
> A manifest list is a single tag that points to multiple platform-specific manifests (e.g., `linux/amd64`, `linux/arm64`). The registry serves the correct one based on the pulling host's architecture — so `docker pull myapp:1.0` works correctly whether run on an x86 CI runner or an ARM-based Graviton EC2 instance.

---

## Advanced Concepts

- **Pull-through cache registries**: mirror Docker Hub locally to avoid rate limits and reduce external dependency in CI
- **OCI Distribution Spec**: the standardized API (`/v2/...`) that all compliant registries (Docker Hub, ECR, GHCR, Harbor) implement — `docker pull`/`push` work identically across them
- **Image signing** (`docker trust`, Sigstore/cosign): cryptographically verify an image was built by a trusted source — supply-chain security (Module 15)

---

## Summary

- Registries store/distribute images via the OCI Distribution Spec — Docker Hub, ECR, GHCR, self-hosted all work the same way
- Tag with git SHAs or digests for deployments; avoid `:latest` in production
- ECR integrates with IAM for auth, supports scanning and lifecycle policies
- Image promotion (re-tagging the same digest across environments) > rebuilding per environment

**Next:** [Module 11 — Multi-Stage Builds](../module-11-multi-stage-builds/README.md) — image size optimization patterns for Node.js and TypeScript.
