# Lab 03 (Advanced) — Triggering and Diagnosing an OOM Kill (Exit 137)

## Objectives

- Intentionally exceed a container's cgroup memory limit
- Diagnose the resulting OOM kill via `docker inspect` and kernel logs
- Understand the relationship between cgroup `memory.max` and exit code 137

## Prerequisites

- Linux host with cgroup v2 (check: `cat /sys/fs/cgroup/cgroup.controllers`)

## Steps

### Step 1: Write a memory-hungry Node script

```bash
mkdir oom-lab && cd oom-lab
cat > index.js << 'EOF'
console.log('Starting memory allocation...');
const chunks = [];
let total = 0;
setInterval(() => {
  const chunk = Buffer.alloc(20 * 1024 * 1024); // 20MB
  chunks.push(chunk);
  total += 20;
  console.log(`Allocated ~${total}MB`);
}, 200);
EOF
```

### Step 2: Run it in a container with a tight memory limit

```bash
docker run -d --name oom-test --memory=100m -v "$(pwd)":/app -w /app node:18-alpine node index.js
```

### Step 3: Watch it die

```bash
docker logs -f oom-test
```

Wait until the container stops (after allocating past ~100MB).

### Step 4: Inspect the result

```bash
docker inspect oom-test | grep -A5 '"State"'
```

Look for:

```json
"Status": "exited",
"OOMKilled": true,
"ExitCode": 137,
```

### Step 5: Check kernel logs (Linux host)

```bash
dmesg | tail -30 | grep -i -E "oom|killed"
```

You should see a line like `Memory cgroup out of memory: Killed process <pid> (node) ...`.

### Step 6: Compare with a sufficient memory limit

```bash
docker rm -f oom-test
docker run -d --name oom-ok --memory=512m -v "$(pwd)":/app -w /app node:18-alpine node index.js
sleep 10
docker inspect -f '{{.State.Status}} OOMKilled={{.State.OOMKilled}}' oom-ok
docker stats --no-stream oom-ok
```

## Expected Output

- `oom-test` container exits with `ExitCode: 137` and `OOMKilled: true`
- `dmesg` shows a kernel message about the cgroup OOM killer terminating the `node` process
- `oom-ok` (with 512m limit) continues running, with `docker stats` showing memory usage climbing toward (but staying under) 512MiB if you let it run longer — eventually it would also OOM since the script never stops allocating

## Verification Checklist

- [ ] `oom-test` exits with code 137
- [ ] `OOMKilled: true` in `docker inspect`
- [ ] Kernel OOM message visible in `dmesg` (Linux host)
- [ ] `oom-ok` survives longer due to higher memory limit

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `dmesg: permission denied` | Need elevated privileges | `sudo dmesg` |
| Container doesn't OOM | Memory limit too high relative to allocation rate, or swap is allowing overflow | Lower `--memory`, or add `--memory-swap=<same value>` to disable swap |
| `OOMKilled: false` but exit code 137 | Process received SIGKILL from elsewhere (e.g., `docker stop` timeout) | Check `docker logs` and timing; OOM is cgroup-memory-specific |

## Why This Matters

Exit code 137 is one of the **most common production incidents** in containerized Node.js apps — usually caused by:
- Memory leaks in long-running Express servers
- Insufficient `--memory` limits for the actual workload (e.g., large JSON parsing, image processing)
- Missing `--max-old-space-size` tuning for the V8 heap relative to the container's memory limit

This lab gives you the diagnostic muscle memory: **137 → check `OOMKilled` → check `dmesg` → check memory limits vs actual usage (`docker stats`)**.
