# Lab 03 (Advanced) — Build a "Container" From Scratch with `unshare` and `cgroups`

## Objectives

- Understand that Docker is built on standard Linux kernel features
- Manually create namespace isolation using `unshare`
- Manually apply a cgroup CPU limit without Docker

> **Note:** This lab requires a real Linux machine or VM (not Docker Desktop's hidden VM directly — use a Linux EC2 instance, a Vagrant VM, or WSL2 with systemd enabled). Requires `sudo`.

## Prerequisites

- A Linux environment with `unshare`, `cgroup` v2 support (most modern distros)
- Root/sudo access

## Steps

### Step 1: Create an isolated process with its own hostname and PID namespace

```bash
sudo unshare --uts --pid --fork --mount-proc bash
```

Inside this new shell:

```bash
hostname
hostname my-fake-container
hostname
ps aux
```

Notice:
- `ps aux` only shows processes inside this namespace (because of `--mount-proc` + `--pid`)
- Changing the hostname here does **not** affect your real host

Exit with `exit`.

### Step 2: Verify host hostname is unaffected

```bash
hostname
```

Should still show your original hostname — proving UTS namespace isolation.

### Step 3: Create a cgroup and limit CPU manually (cgroup v2)

Check cgroup version:

```bash
mount | grep cgroup
```

Create a cgroup:

```bash
sudo mkdir /sys/fs/cgroup/demo
echo "50000 100000" | sudo tee /sys/fs/cgroup/demo/cpu.max
```

This limits the cgroup to 50% of one CPU core (50ms out of every 100ms).

### Step 4: Add a CPU-burning process to the cgroup

In one terminal, start a CPU-intensive loop:

```bash
yes > /dev/null &
echo $! | sudo tee /sys/fs/cgroup/demo/cgroup.procs
```

### Step 5: Observe CPU usage

```bash
top
```

Find the `yes` process — it should be capped around 50% CPU instead of 100%.

### Step 6: Cleanup

```bash
sudo kill %1
sudo rmdir /sys/fs/cgroup/demo
```

## Expected Output

- New shell from `unshare` has its own hostname and minimal `ps aux` output
- Host hostname remains unchanged
- `yes` process CPU usage is capped near 50% after being added to the cgroup

## Verification Checklist

- [ ] `hostname` inside `unshare` shell can be changed independently of host
- [ ] `ps aux` inside `unshare --pid --mount-proc` shows isolated process tree
- [ ] cgroup `cpu.max` successfully limits `yes` process to ~50% CPU
- [ ] Host returns to normal after cleanup

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `unshare: command not found` | `util-linux` not installed | `apt install util-linux` (usually pre-installed) |
| `mount: /proc: permission denied` | Missing `--mount-proc` or not root | Re-run with `sudo` and `--mount-proc` |
| `/sys/fs/cgroup/demo: No such file or directory` | cgroup v1 system, different hierarchy | Check `cat /proc/filesystems | grep cgroup` and adjust path to `/sys/fs/cgroup/cpu/demo` for v1 |
| CPU not actually limited | Process added to wrong cgroup, or v1/v2 mismatch | Verify with `cat /sys/fs/cgroup/demo/cgroup.procs` |

## Why This Lab Matters

This is **literally** a simplified version of what Docker does internally:

- `unshare` ≈ namespace creation step in `docker run`
- writing to `cgroup.procs` and `cpu.max` ≈ what happens when you pass `--cpus=0.5` to `docker run`
- `pivot_root`/`chroot` (not covered here, see Module 03) ≈ how the container gets its own filesystem root

After this lab, "Docker creates namespaces and cgroups" should feel like a concrete, hands-on fact — not an abstract buzzword.
