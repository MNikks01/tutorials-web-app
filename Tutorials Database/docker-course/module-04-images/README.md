# Module 04 — Images Deep Dive

## Folder Structure

```
module-04-images/
├── README.md
└── labs/
    ├── lab-01-beginner.md
    ├── lab-02-intermediate.md
    └── lab-03-advanced.md
```

---

## 1. Introduction

In Module 03 you learned that images are stacks of layers consumed via OverlayFS. This module focuses on the **commands and workflows** around images: `docker images`, `docker pull`, `docker push`, `docker tag`, `docker build` (preview — full Dockerfile coverage in Module 06), manifests, and registries.

---

## 2. Why This Topic Exists

Images are the **unit of distribution** in the container ecosystem — the equivalent of an npm package, but for entire runtime environments. Without a standard image format and distribution protocol, you couldn't reliably move an application from your laptop to CI to production.

---

## 3. Problem It Solves

- **"How do I ship my app + its environment as one thing?"** → an image
- **"How do I version my app + environment together?"** → tags and digests
- **"How do I distribute it to my team / servers / cloud?"** → registries (Docker Hub, ECR, GHCR, private registries)
- **"How do I avoid re-downloading the same base layers for every service?"** → shared, content-addressed layers

---

## 4. Internal Architecture: Image Anatomy

```mermaid
graph TB
    subgraph "Image: node:18-alpine (conceptual)"
        Manifest["Manifest (JSON)<br/>- config digest<br/>- layer digests + media types"]
        Config["Image Config (JSON)<br/>- Env, Cmd, Entrypoint, WorkingDir<br/>- Exposed ports<br/>- History"]
        L1["Layer 1: Alpine base FS"]
        L2["Layer 2: Node binary + npm"]
        L3["Layer 3: (your COPY/RUN layers)"]
    end
    Manifest --> Config
    Manifest --> L1
    Manifest --> L2
    Manifest --> L3
```

- **Manifest**: a JSON document listing the image's config blob digest and an ordered list of layer digests (each layer is a gzip'd tarball, content-addressed by SHA256).
- **Config**: JSON describing runtime defaults — `ENV`, `CMD`, `ENTRYPOINT`, `WORKDIR`, `EXPOSE`, `USER`, plus the build **history** (one entry per Dockerfile instruction).
- **Layers**: each is an immutable filesystem diff. Identical layers across different images (e.g., the same Alpine base) are stored **once** and shared.

### Manifest Lists / Multi-Arch Images

Modern images are often **manifest lists** (a.k.a. "multi-arch images") — a manifest that points to multiple platform-specific manifests (e.g., `linux/amd64`, `linux/arm64`). When you `docker pull node:18-alpine` on an M1/M2 Mac, Docker automatically selects the `arm64` manifest.

```mermaid
graph TB
    ML["Manifest List (Index)<br/>node:18-alpine"]
    ML --> AMD["Manifest: linux/amd64"]
    ML --> ARM["Manifest: linux/arm64"]
    ML --> ARM7["Manifest: linux/arm/v7"]
    AMD --> AMDLayers["amd64 layers + config"]
    ARM --> ARMLayers["arm64 layers + config"]
```

---

## 5. Detailed Command Reference

### 5.1 `docker images` (a.k.a. `docker image ls`)

**Purpose:** List locally stored images.

**Syntax:**
```bash
docker images [OPTIONS] [REPOSITORY[:TAG]]
```

**Common options:**
- `-a, --all`: show all images, including intermediate/dangling layers
- `-q, --quiet`: only show image IDs (useful for scripting)
- `--filter`: filter by criteria, e.g., `--filter "dangling=true"`
- `--format`: custom output with Go templates, e.g., `--format "table {{.Repository}}\t{{.Tag}}\t{{.Size}}"`

**Examples:**
```bash
docker images
docker images node
docker images --filter "dangling=true"
docker images --format "{{.Repository}}:{{.Tag}} -> {{.Size}}"
```

**Production usage:** Used in cleanup scripts and CI to audit local image storage, e.g., `docker images -q --filter "dangling=true" | xargs -r docker rmi`.

**Troubleshooting:** If an image you expect isn't listed, check you're not looking at the wrong Docker context (`docker context ls`) — common in multi-environment setups (local vs remote builders).

---

### 5.2 `docker pull`

**Purpose:** Download an image (or specific platform manifest) from a registry to local storage.

**Syntax:**
```bash
docker pull [OPTIONS] NAME[:TAG|@DIGEST]
```

**Common options:**
- `-a, --all-tags`: pull all tags for a repository
- `--platform`: specify platform (e.g., `--platform linux/amd64`) — useful on Apple Silicon when you need an x86 image

**Examples:**
```bash
docker pull node:18-alpine
docker pull nginx@sha256:abc123...   # pull by digest (immutable reference)
docker pull --platform linux/amd64 node:18-alpine
```

**Production usage:** CI/CD pipelines pull base images by digest for **fully reproducible builds**. Pre-pulling images on EC2/ECS hosts ("warming" the cache) reduces deployment latency.

**Troubleshooting:**
- `manifest unknown`: tag doesn't exist for that repository — check spelling/registry
- `no matching manifest for linux/arm64`: image doesn't support your platform — use `--platform linux/amd64` (will run via emulation, slower)
- `unauthorized: authentication required`: need `docker login` for private images

---

### 5.3 `docker push`

**Purpose:** Upload a local image to a registry.

**Syntax:**
```bash
docker push [OPTIONS] NAME[:TAG]
```

**Examples:**
```bash
docker login
docker tag myapp:1.0 myusername/myapp:1.0
docker push myusername/myapp:1.0

# AWS ECR example
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com
docker tag myapp:1.0 <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0
docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0
```

**Production usage:** CI pipelines push images tagged with the git SHA (`myapp:abc1234`) AND a mutable tag (`myapp:latest` or `myapp:staging`) so deployments can reference either an immutable build or a "rolling" environment tag.

**Troubleshooting:**
- `denied: requested access to the resource is denied`: not logged in, or repository doesn't exist (some registries require pre-creating the repo, e.g., ECR)
- Pushing very large images timing out: split into smaller layers, use multi-stage builds (Module 11)

---

### 5.4 `docker build`

**Purpose:** Build an image from a Dockerfile. (Full deep dive in Module 06; here we cover the command itself.)

**Syntax:**
```bash
docker build [OPTIONS] PATH | URL | -
```

**Common options:**
- `-t, --tag`: name and tag the image (`-t myapp:1.0`)
- `-f, --file`: specify Dockerfile path (default: `PATH/Dockerfile`)
- `--build-arg`: pass build-time variables
- `--no-cache`: disable layer cache
- `--target`: build a specific stage in a multi-stage Dockerfile
- `--platform`: target platform for the build

**Examples:**
```bash
docker build -t myapp:1.0 .
docker build -f Dockerfile.prod -t myapp:prod .
docker build --build-arg NODE_ENV=production -t myapp:prod .
docker build --target builder -t myapp:builder .
```

**Production usage:** CI runs `docker build --build-arg GIT_SHA=$CI_COMMIT_SHA -t myapp:$CI_COMMIT_SHA .` then pushes that exact tag through environments.

---

### 5.5 `docker tag`

**Purpose:** Create an additional name (tag) pointing to an existing image — does NOT duplicate data, just adds a reference.

**Syntax:**
```bash
docker tag SOURCE_IMAGE[:TAG] TARGET_IMAGE[:TAG]
```

**Examples:**
```bash
docker tag myapp:1.0 myapp:latest
docker tag myapp:1.0 myusername/myapp:1.0
docker tag myapp:1.0 123456789.dkr.ecr.us-east-1.amazonaws.com/myapp:1.0
```

**Production usage:** Standard pattern — build once with the git SHA tag, then `docker tag` it as `latest`/`staging`/`prod` aliases before pushing all tags.

---

## 6. The `docker run nginx` Image-Resolution Path (Recap & Extension)

When you reference `nginx` without a registry prefix, Docker expands it to `docker.io/library/nginx:latest`. The general format is:

```
[REGISTRY_HOST[:PORT]/]REPOSITORY[:TAG|@DIGEST]
```

| Reference | Expands to |
|---|---|
| `nginx` | `docker.io/library/nginx:latest` |
| `myuser/myapp` | `docker.io/myuser/myapp:latest` |
| `nginx:1.25` | `docker.io/library/nginx:1.25` |
| `123.dkr.ecr.us-east-1.amazonaws.com/myapp:prod` | (explicit ECR registry) |
| `nginx@sha256:abcd...` | exact immutable image, regardless of tag |

---

## 7. Real-World Use Cases

- A platform team maintains a set of "golden base images" (`company/node-base:18`) with security patches and standard tooling pre-installed; all service teams `FROM company/node-base:18`.
- Multi-arch images allow the same `myapp:1.0` tag to work on both Intel CI runners and Apple Silicon developer laptops and ARM-based AWS Graviton production instances.

---

## 8. Production Use Cases

- **Immutable deploys**: Kubernetes/ECS task definitions reference images by digest (`@sha256:...`) for guaranteed reproducibility — a redeploy always pulls the exact same bytes.
- **Image promotion pipelines**: the same image artifact is retagged (not rebuilt) as it moves dev → staging → prod, ensuring what's tested is what ships.
- **Registry mirrors/caches**: large orgs run pull-through caches (e.g., ECR pull-through cache, Harbor) to avoid rate limits on Docker Hub and reduce latency.

---

## 9. Common Mistakes

1. Tagging with `latest` and assuming it means "the newest" — it's just a string; nothing enforces recency.
2. Rebuilding an image for each environment instead of promoting the same artifact — breaks the "build once, deploy everywhere" principle.
3. Not cleaning up dangling images (`<none>:<none>`) left behind by repeated builds — fills disk over time.
4. Pulling `:latest` in production Dockerfiles/Compose files, causing non-reproducible deployments.
5. Confusing `docker rmi` (remove image) with removing a tag — if multiple tags point to the same image ID, `docker rmi` on one tag just removes that reference unless `-f` and it's the last reference.

---

## 10. Best Practices

- Tag images with both a unique identifier (git SHA, build number) and meaningful environment tags
- Use `.dockerignore` to keep build context small (Module 06)
- Regularly run `docker image prune` (and `-a` for unused images) in CI runners and dev machines
- Use digest pinning for base images in production Dockerfiles when reproducibility is critical
- Document your image's `ENV`/`EXPOSE`/`CMD` defaults clearly (or via `docker inspect`)

---

## 11. Security Considerations

- Scan images for vulnerabilities before pushing (Trivy, Docker Scout, Snyk — Module 15)
- Use minimal base images (`alpine`, `distroless`) to reduce attack surface
- Never bake secrets (API keys, `.env` files with credentials) into image layers — even if deleted in a later layer, they remain in earlier layers' history (Module 15 covers this in depth)
- Verify image provenance — use signed images (Docker Content Trust / Notary, Sigstore/cosign) for supply-chain security

---

## 12. Hands-On Labs

- [`labs/lab-01-beginner.md`](./labs/lab-01-beginner.md) — Pull, tag, and push to Docker Hub
- [`labs/lab-02-intermediate.md`](./labs/lab-02-intermediate.md) — Inspect manifests and multi-arch images with `docker manifest`/`docker buildx imagetools`
- [`labs/lab-03-advanced.md`](./labs/lab-03-advanced.md) — Demonstrate the "secret left in earlier layer" problem

---

## 13. Assignments

1. Build a tiny image (`FROM alpine`, `RUN echo hello > /hello.txt`), tag it 3 different ways, then run `docker images` and explain why all 3 tags show the same `IMAGE ID`.
2. Pull `nginx:alpine` and `nginx:latest`. Compare their `RootFS.Layers` digests with `docker inspect`. Are any layers shared?
3. Write the exact sequence of commands to build an image, tag it for AWS ECR, authenticate, and push it.
4. Explain the difference between `docker rmi myimage:1.0` when it's the only tag vs. when 3 tags point to the same image ID.

---

## 14. Interview Questions

**Q1: What's the difference between an image tag and an image digest?**
> A tag is a mutable, human-readable label (e.g., `node:18`) that can be reassigned to point to different image content over time. A digest (`sha256:...`) is an immutable, content-addressed identifier — it always refers to exactly one set of bytes. Production systems should reference digests for guaranteed reproducibility.

**Q2: How does Docker decide which image to pull on different CPU architectures?**
> If the registry serves a manifest list (multi-arch image), Docker inspects your platform (`linux/amd64`, `linux/arm64`, etc.) and pulls the manifest matching your architecture automatically.

**Q3: Why shouldn't you bake secrets into a Docker image, even if you delete them in a later layer?**
> Each layer is immutable and stored separately; deleting a file in a later layer only adds a "whiteout" marker — the original layer containing the secret still exists in the image's layer history and can be extracted by anyone with access to the image.

**Q4: What's the "build once, deploy everywhere" principle and why does it matter?**
> An artifact (image) should be built exactly once (typically in CI) and then promoted unchanged through environments via re-tagging, rather than rebuilt per environment — ensuring what was tested is exactly what runs in production.

---

## 15. Advanced Concepts

- **Content-addressable storage**: every layer and manifest is identified by the SHA256 hash of its content — this is what enables deduplication and integrity verification
- **`docker buildx imagetools inspect`**: inspect manifest lists/multi-arch images without pulling
- **OCI image format vs Docker image format (v2 schema 2)**: largely converged; `buildx`/BuildKit produces OCI-compliant images by default
- **Image signing**: Sigstore/cosign, Docker Content Trust (DCT) for verifying image provenance in supply-chain-secure pipelines

---

## 16. Summary

- Images = manifest + config + layers, all content-addressed
- `docker pull/push/tag/build/images` form the core image lifecycle commands
- Multi-arch images (manifest lists) let one tag serve multiple CPU architectures
- "Build once, promote everywhere" + digest pinning = reproducible production deployments
- Never bake secrets into images — they persist in layer history forever

**Next:** [Module 05 — Containers](../module-05-containers/README.md) — the full container lifecycle command set.
