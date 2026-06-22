# Lab 02 (Intermediate) — Process & Filesystem Isolation in Practice

## Objectives

- Prove that containers have isolated process trees (PID namespace)
- Prove that containers have isolated filesystems
- Observe shared kernel between host and container

## Prerequisites

- Completion of Lab 01
- Linux host or Docker Desktop with a Linux VM (default)

## Steps

### Step 1: Start two containers from the same image

```bash
docker run -d --name app1 nginx
docker run -d --name app2 nginx
```

### Step 2: Inspect process trees

Inside `app1`:

```bash
docker exec app1 ps aux
```

Inside `app2`:

```bash
docker exec app2 ps aux
```

Notice both show `nginx` as PID 1 (or close to it) — each container believes it owns its own process tree.

### Step 3: View from the host

On a Linux host (or via `docker run --privileged --pid=host ...` for Docker Desktop), run:

```bash
ps aux | grep nginx
```

You'll see the **same nginx processes** visible from the host, but with different (real) PIDs — proving containers don't have separate kernels, just separate *views* of the same process table.

### Step 4: Filesystem isolation

```bash
docker exec app1 sh -c "echo 'hello from app1' > /tmp/test.txt"
docker exec app2 sh -c "cat /tmp/test.txt"
```

**Expected:** `app2` cannot see the file created in `app1` — `cat: /tmp/test.txt: No such file or directory`.

### Step 5: Shared kernel proof

```bash
docker exec app1 uname -r
docker exec app2 uname -r
uname -r   # on host (Linux) or `docker run --rm alpine uname -r` on Docker Desktop
```

All three should report the **same kernel version** — containers don't have their own kernel.

### Step 6: Network isolation

```bash
docker exec app1 hostname -i
docker exec app2 hostname -i
```

Each container gets its own IP address from Docker's bridge network.

## Expected Output

- Each container's `ps aux` shows nginx as a top-level process (low PID)
- Files created in one container are invisible in another
- `uname -r` is identical across host and containers (shared kernel)
- Each container has a distinct IP address

## Verification Checklist

- [ ] `app1` and `app2` both show nginx with low PIDs internally
- [ ] `/tmp/test.txt` exists in `app1` but not `app2`
- [ ] Kernel version matches across host and both containers
- [ ] `app1` and `app2` have different IPs

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `docker exec` fails with "container not running" | Container exited | Check `docker ps -a`, inspect logs with `docker logs app1` |
| Can't see host processes | Docker Desktop runs Linux in a hidden VM | This is expected on Mac/Windows; the comparison still works between containers |
| `hostname -i` not found | Minimal image without `iproute2`/`net-tools` | Use `hostname -i` on `nginx` (Debian-based) or `ip addr` |

## Cleanup

```bash
docker rm -f app1 app2
```
