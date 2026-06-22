# Lab 03 (Advanced) — Image Layers, History & Disk Usage Analysis

## Objectives

- Understand how images are composed of layers
- Use `docker history` and `docker inspect` to analyze layers
- Analyze disk usage with `docker system df -v`

## Steps

### Step 1: Inspect layer history of an official image

```bash
docker pull node:18-alpine
docker history node:18-alpine
```

Observe the list of layers, their sizes, and the commands that created them.

### Step 2: Compare with a larger image

```bash
docker pull node:18
docker history node:18
```

Compare total size and layer count vs `node:18-alpine`.

### Step 3: Inspect image metadata

```bash
docker inspect node:18-alpine
```

Look for:
- `RootFS.Layers` — the list of layer digests
- `Config.Env` — default environment variables
- `Config.Cmd` / `Config.Entrypoint`

### Step 4: Disk usage breakdown

```bash
docker system df
docker system df -v
```

Note how much space images, containers, volumes, and build cache consume.

### Step 5: Shared layers experiment

```bash
docker pull node:18-alpine
docker pull node:20-alpine
docker system df -v
```

Notice that some base layers (e.g., the Alpine base) may be shared/reused between these images, reducing total disk usage compared to the sum of individual image sizes.

### Step 6: Export and examine an image's filesystem

```bash
docker create --name temp-inspect node:18-alpine
docker export temp-inspect -o node-alpine.tar
mkdir extracted && tar -xf node-alpine.tar -C extracted
ls extracted
docker rm temp-inspect
```

## Expected Output

- `docker history` shows multiple layers, each with a size and the Dockerfile instruction that created it
- `node:18` is significantly larger than `node:18-alpine` (hundreds of MB vs tens of MB)
- `RootFS.Layers` lists multiple `sha256:...` digests
- Exported tarball contains a full Linux filesystem (`bin/`, `etc/`, `usr/`, etc.)

## Verification Checklist

- [ ] `docker history` output understood — each row = one layer
- [ ] Size difference between Alpine and Debian-based images explained
- [ ] `RootFS.Layers` digests identified in `docker inspect`
- [ ] Exported filesystem successfully extracted and explored

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker export` fails on running container | Some drivers restrict export of running containers | Stop the container first, or use `docker create` (doesn't start it) as shown |
| Disk usage seems inconsistent | Build cache and dangling images counted separately | Run `docker system df -v` for full breakdown; use `docker builder prune` for build cache |

## Why This Matters

Understanding layers is essential for Module 04 (Images), Module 06 (Dockerfile), and Module 11 (Multi-stage builds) — nearly every image optimization technique comes down to **minimizing layer count and layer size, and maximizing layer cache reuse**.
