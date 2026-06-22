# Lab 02 (Intermediate) — Inspecting Manifests & Multi-Arch Images

## Objectives

- Inspect an image manifest without pulling the full image
- Understand manifest lists (multi-arch images)
- Compare platform-specific digests

## Steps

### Step 1: Enable buildx (usually default in modern Docker)

```bash
docker buildx version
```

### Step 2: Inspect a multi-arch image

```bash
docker buildx imagetools inspect node:18-alpine
```

**Expected output (abridged):**
```
Name:      docker.io/library/node:18-alpine
MediaType: application/vnd.oci.image.index.v1+json
Digest:    sha256:...

Manifests:
  Name:      docker.io/library/node:18-alpine@sha256:...
  Platform:  linux/amd64

  Name:      docker.io/library/node:18-alpine@sha256:...
  Platform:  linux/arm64

  Name:      docker.io/library/node:18-alpine@sha256:...
  Platform:  linux/arm/v7
```

### Step 3: Pull a specific platform

```bash
docker pull --platform linux/amd64 node:18-alpine
docker inspect node:18-alpine | grep -i architecture
```

```bash
docker pull --platform linux/arm64 node:18-alpine
docker inspect node:18-alpine | grep -i architecture
```

(Note: only one platform's image can have a given local tag at a time — the second pull overwrites the local tag's architecture, but both are cached by digest.)

### Step 4: Inspect raw manifest with curl (no auth needed for public images via token)

```bash
TOKEN=$(curl -s "https://auth.docker.io/token?service=registry.docker.io&scope=repository:library/node:pull" | grep -o '"token":"[^"]*' | cut -d'"' -f4)
curl -s -H "Authorization: Bearer $TOKEN" \
  -H "Accept: application/vnd.oci.image.index.v1+json" \
  https://registry-1.docker.io/v2/library/node/manifests/18-alpine | head -50
```

### Step 5: Pin by digest

From Step 2's output, copy an `amd64` digest and pull by digest:

```bash
docker pull node@sha256:<digest-from-step-2>
```

## Expected Output

- `imagetools inspect` lists multiple platform manifests under one tag
- `docker inspect` shows `Architecture: amd64` or `arm64` depending on which platform you pulled
- Raw curl output shows JSON manifest list structure
- Pulling by digest succeeds and is architecture-specific

## Verification Checklist

- [ ] Identified at least 3 platform manifests for `node:18-alpine`
- [ ] Successfully pulled both `amd64` and `arm64` variants
- [ ] Raw registry API manifest list retrieved via curl
- [ ] Digest-pinned pull succeeds

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `imagetools inspect` fails | Old Docker version without buildx | Update Docker, or use `docker manifest inspect node:18-alpine` (legacy, requires `DOCKER_CLI_EXPERIMENTAL=enabled`) |
| curl returns 401 | Token request malformed | Double-check the `scope` parameter matches `repository:<repo>:pull` exactly |
| Platform pull "no matching manifest" | Some images don't publish all platforms | Check `imagetools inspect` output for available platforms first |
