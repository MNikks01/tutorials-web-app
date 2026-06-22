# Lab 02 (Intermediate) — Inspecting OverlayFS Layers on Disk

## Objectives

- Locate image and container layers on disk
- Observe the `lowerdir`/`upperdir`/`merged`/`workdir` structure of OverlayFS
- Witness Copy-on-Write in action

## Prerequisites

- Linux host with `overlay2` storage driver (check with `docker info | grep "Storage Driver"`)
- Root/sudo access (or the `nsenter1` trick from Lab 01 for Docker Desktop)

## Steps

### Step 1: Confirm storage driver

```bash
docker info | grep -A1 "Storage Driver"
```

### Step 2: Run a container and find its GraphDriver data

```bash
docker run -d --name layertest nginx
docker inspect layertest | grep -A10 GraphDriver
```

You'll see something like:

```json
"GraphDriver": {
  "Data": {
    "LowerDir": "/var/lib/docker/overlay2/abc.../diff:/var/lib/docker/overlay2/def.../diff:...",
    "MergedDir": "/var/lib/docker/overlay2/xyz.../merged",
    "UpperDir": "/var/lib/docker/overlay2/xyz.../diff",
    "WorkDir": "/var/lib/docker/overlay2/xyz.../work"
  },
  "Name": "overlay2"
}
```

### Step 3: Explore each directory

```bash
ls /var/lib/docker/overlay2/<xyz>/diff       # upperdir - container's own changes (initially empty)
ls /var/lib/docker/overlay2/<abc>/diff       # one of the lowerdirs - image layer content
```

### Step 4: Trigger Copy-on-Write

```bash
docker exec layertest sh -c "echo 'modified' > /usr/share/nginx/html/index.html"
```

Now check the upperdir again:

```bash
ls /var/lib/docker/overlay2/<xyz>/diff/usr/share/nginx/html/
cat /var/lib/docker/overlay2/<xyz>/diff/usr/share/nginx/html/index.html
```

The modified file now appears in the **upperdir**, even though the original `index.html` lives in a lowerdir (image layer) — this is the copy-up.

### Step 5: Confirm the merged view from inside the container

```bash
docker exec layertest cat /usr/share/nginx/html/index.html
```

This matches the upperdir's version — OverlayFS resolves reads to the topmost layer that has the file.

### Step 6: Delete a file and observe a "whiteout"

```bash
docker exec layertest rm /usr/share/nginx/html/50x.html
ls -la /var/lib/docker/overlay2/<xyz>/diff/usr/share/nginx/html/
```

Look for a character device file (whiteout marker, `c 0,0`) representing the deletion.

## Expected Output

- `GraphDriver.Data` shows multiple `LowerDir` paths (one per image layer) and one `UpperDir`/`MergedDir`/`WorkDir`
- Before any writes, `UpperDir` is empty (or near-empty)
- After `echo > index.html`, the file appears in `UpperDir`, copied up from the lowerdir
- After `rm 50x.html`, a whiteout character device appears in `UpperDir`

## Verification Checklist

- [ ] Identified `overlay2` directories for a running container
- [ ] Found image layer content in `LowerDir`
- [ ] Observed copy-up behavior after modifying a file
- [ ] Observed whiteout file after deleting a file

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Permission denied browsing `/var/lib/docker` | Needs root | `sudo` or use the `nsenter1` trick from Lab 01 |
| `GraphDriver.Data` is empty | Different storage driver (e.g., `overlayfs` on some setups, or running in a sandboxed environment without overlay support) | Check `docker info`; some sandboxes use `vfs` driver, in which case each layer is a full copy (no overlay structure) |

## Cleanup

```bash
docker rm -f layertest
```
