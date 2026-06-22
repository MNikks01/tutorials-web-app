# Lab 01 (Beginner) — Observe Namespaces & Cgroups of a Running Container

## Objectives

- Find the host PID of a containerized process
- Inspect its namespaces via `/proc`
- Inspect its cgroup limits

## Prerequisites

- Linux host (or Docker Desktop's Linux VM accessed via a privileged container, see Step 0)

## Steps

### Step 0 (Docker Desktop users only): get a shell in the Docker VM

```bash
docker run -it --rm --privileged --pid=host justincormack/nsenter1
```

This drops you into the actual Linux VM backing Docker Desktop. Run all subsequent steps here.

### Step 1: Start a container and find its host PID

```bash
docker run -d --name web nginx
docker inspect -f '{{.State.Pid}}' web
```

Note this PID (e.g., `12345`).

### Step 2: Examine its namespaces

```bash
ls -la /proc/12345/ns/
```

You'll see symlinks like `pid -> pid:[4026532341]`, `net -> net:[4026532344]`, etc. — each number is a unique namespace ID.

### Step 3: Compare to your own shell's namespaces

```bash
ls -la /proc/$$/ns/
```

Your shell's namespace IDs should differ from the container's (except possibly `user` and `cgroup` if not remapped).

### Step 4: Inspect the container's cgroup

```bash
cat /proc/12345/cgroup
```

### Step 5: View cgroup limits (cgroup v2 example)

```bash
docker run -d --name limited --memory=256m --cpus=0.5 nginx
PID=$(docker inspect -f '{{.State.Pid}}' limited)
cat /proc/$PID/cgroup
# Find the cgroup path, then:
cat /sys/fs/cgroup/<path-from-above>/memory.max
cat /sys/fs/cgroup/<path-from-above>/cpu.max
```

## Expected Output

- `/proc/<pid>/ns/` shows distinct namespace inode numbers for `pid`, `net`, `mnt`, `uts`, `ipc`, `cgroup`
- The container's `pid` namespace differs from your shell's
- `memory.max` shows `268435456` (256MB in bytes)
- `cpu.max` shows `50000 100000` (0.5 CPU)

## Verification Checklist

- [ ] Found the host PID of a container via `docker inspect`
- [ ] Confirmed namespace IDs differ between container and host shell
- [ ] Located the container's cgroup directory under `/sys/fs/cgroup/`
- [ ] Verified `--memory=256m` and `--cpus=0.5` are reflected in `memory.max` and `cpu.max`

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `/proc/<pid>` doesn't exist | Wrong PID, or you're not in the same PID namespace as dockerd | Use Step 0 to get into the Docker VM/host namespace |
| `cgroup.max` files not found | cgroup v1 system | Look under `/sys/fs/cgroup/memory/<path>/memory.limit_in_bytes` and `/sys/fs/cgroup/cpu/<path>/cpu.cfs_quota_us` instead |

## Cleanup

```bash
docker rm -f web limited
```
