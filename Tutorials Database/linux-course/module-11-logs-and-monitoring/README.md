# Module 11: Logs and Monitoring

> **Module focus:** Where logs live, how to read/rotate them, and the foundational monitoring metrics (CPU, memory, disk, load) — extended to container and Kubernetes logging patterns.

---

## 1. Introduction

"It's broken" is the start of every incident — logs and metrics are how you find out *why*. This module covers traditional Linux logging (`/var/log/`, `journald`, `logrotate`), system resource monitoring (`free`, `vmstat`, `iostat`, `df`), and how these concepts map onto centralized logging and monitoring in containerized/cloud environments (Docker logging drivers, Kubernetes log aggregation, CloudWatch).

---

## 2. Why This Topic Matters

- **Incident response starts with logs**: a production outage at 2 AM means `journalctl`/`docker logs`/`kubectl logs` are your first stop.
- **Disk-full incidents** are extremely common — and almost always caused by unrotated logs filling `/var/log` or Docker container logs growing unbounded.
- **"My container's logs disappeared after restart"** — understanding that container logs are typically ephemeral unless captured by a logging driver/sidecar.
- **Resource monitoring** (`free`, `top`, `df`, `iostat`) is how you detect problems BEFORE they become outages — proactive vs reactive ops.
- Sets up Module 17 (Kubernetes logging architecture) and Module 20 (production monitoring setup).

---

## 3. Theory

### 3.1 Where Logs Live

| Location | Contents |
|---|---|
| `/var/log/syslog` (Debian/Ubuntu) or `/var/log/messages` (RHEL) | General system messages |
| `/var/log/auth.log` / `/var/log/secure` | Authentication/sudo events |
| `/var/log/kern.log` | Kernel messages |
| `journald` (binary, via `journalctl`) | Modern systemd-based logging — increasingly the primary source |
| `/var/log/nginx/access.log`, `error.log` | Application-specific logs |
| `/var/log/dpkg.log` / `/var/log/yum.log` | Package management history |

### 3.2 Log Rotation — Why It's Essential

Without rotation, log files grow unboundedly until they fill the disk. **`logrotate`** (run daily via cron/systemd timer) handles: renaming/compressing old logs, truncating/recreating the active log file, and deleting logs older than a retention period.

```mermaid
flowchart LR
    A["app.log<br/>(growing)"] -->|"logrotate runs"| B["app.log (new, empty)"]
    A --> C["app.log.1"]
    C -->|"next rotation"| D["app.log.2.gz"]
    D -->|"next rotation"| E["app.log.3.gz"]
    E -->|"exceeds 'rotate N'"| F["deleted"]
```

### 3.3 Resource Monitoring Categories

```mermaid
flowchart TB
    A["System Health"] --> CPU["CPU<br/>(top, vmstat, uptime)"]
    A --> MEM["Memory<br/>(free, vmstat)"]
    A --> DISK["Disk<br/>(df, du, iostat)"]
    A --> NET["Network<br/>(ss, sar -n)"]
    A --> PROC["Processes<br/>(ps, top - Module 06)"]
```

---

## 4. Internal Working

### 4.1 How `journald` Stores and Indexes Logs

`journald` stores logs in a binary, structured, indexed format (`/var/log/journal/` if persistent storage is enabled, otherwise `/run/log/journal/` — volatile, lost on reboot). Each entry has structured fields (`_PID`, `_SYSTEMD_UNIT`, `_UID`, `PRIORITY`, `MESSAGE`, timestamp) — enabling fast filtering (`journalctl -u myapp -p err`) without text-parsing like grep on flat files.

```bash
# Enable persistent journal storage (survives reboots) - common production setup
sudo mkdir -p /var/log/journal
sudo systemctl restart systemd-journald
```

### 4.2 Memory Accounting — Why `free -h` Output Confuses People

```mermaid
flowchart TB
    TOTAL["Total RAM: 8 GB"]
    TOTAL --> USED["Used by processes: 3 GB"]
    TOTAL --> BUFFCACHE["Buffers/Cache: 4 GB<br/>(Linux uses 'free' RAM<br/>for disk caching - reclaimable)"]
    TOTAL --> FREE["Truly free: 1 GB"]

    NOTE["'available' column in free -h ≈<br/>FREE + reclaimable BUFFCACHE<br/>= the number that actually matters"]
```

Linux aggressively uses "free" memory for disk caching (making file reads faster) — this memory is instantly reclaimable if an application needs it. The `available` column (not `free`) is what indicates true memory pressure. **This directly parallels how Kubernetes/cgroups account for container memory** — `docker stats` and `kubectl top` can show confusingly high memory usage that includes reclaimable cache.

### 4.3 Container Logging Architecture (Preview of Module 17)

```mermaid
flowchart TB
    subgraph Container["Container"]
        APP["App writes to<br/>stdout/stderr"]
    end
    APP --> RUNTIME["Container runtime<br/>(containerd/Docker)"]
    RUNTIME --> DRIVER["Logging driver<br/>(json-file, journald,<br/>fluentd, awslogs)"]
    DRIVER --> STORAGE["Log storage<br/>(local JSON files,<br/>CloudWatch, ELK, Loki)"]

    NOTE["Container's own filesystem logs<br/>(if app writes to files instead of stdout)<br/>are LOST when container is removed<br/>unless on a persistent volume"]
```

**The 12-factor app principle**: applications should log to `stdout`/`stderr`, NOT to files — letting the container runtime/orchestrator handle log collection, rotation, and shipping.

---

## 5. Visual Diagrams

### 5.1 Disk-Full Incident Diagnosis Flow

```mermaid
flowchart TD
    A["Alert: disk 95% full"] --> B["df -h - which filesystem?"]
    B --> C["du -sh /var/log/* | sort -rh | head"]
    C --> D{"Large log files?"}
    D -->|Yes| E["Check logrotate config<br/>/etc/logrotate.d/"]
    D -->|No| F["du -sh /var/lib/docker/*<br/>(Docker images/containers/volumes)"]
    F --> G["docker system df<br/>docker system prune"]
    E --> H["Fix rotation config,<br/>manually rotate/truncate<br/>(NEVER rm an open log file<br/>without truncating first)"]
```

### 5.2 Monitoring Stack Layers

```mermaid
flowchart LR
    A["Linux primitives<br/>(/proc, free, df, ps)"] --> B["Node exporter<br/>(Prometheus)"]
    B --> C["Prometheus<br/>(scrapes & stores metrics)"]
    C --> D["Grafana<br/>(dashboards)"]
    A --> E["CloudWatch Agent<br/>(AWS)"]
    E --> F["CloudWatch Metrics/Logs"]
```

---

## 6. Detailed Explanations

### 6.1 `free -h` — Memory Overview

```bash
free -h
#               total        used        free      shared  buff/cache   available
# Mem:           7.8Gi       2.1Gi       0.5Gi       0.1Gi       5.2Gi       5.4Gi
# Swap:          2.0Gi       0.0Gi       2.0Gi
```

`available` (5.4Gi) is the realistic "how much can a new process use" figure — much higher than `free` (0.5Gi) because most of `buff/cache` is reclaimable.

### 6.2 `df` and `du` — Disk Usage

```bash
df -h                 # disk space per filesystem (human-readable)
df -i                 # inode usage (Module 02)
du -sh /var/log/*     # size of each item in /var/log
du -sh /var/log/* | sort -rh | head -10   # top 10 largest
```

### 6.3 `vmstat` and `iostat` — System Activity

```bash
vmstat 2 5    # sample every 2 seconds, 5 times
#  procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----
#  r  b   swpd   free   buff  cache   si   so    bi    bo   in   cs us sy id wa st
```

Key columns: `r` (processes waiting for CPU — sustained high values = CPU-bound); `wa` (% time waiting on I/O — high values = disk bottleneck); `si`/`so` (swap in/out — any sustained non-zero value indicates memory pressure).

```bash
iostat -x 2     # extended disk I/O stats (may need: apt install sysstat)
```

### 6.4 `logrotate` Configuration

```bash
cat /etc/logrotate.d/myapp
# /var/log/myapp/*.log {
#     daily
#     rotate 14
#     compress
#     delaycompress
#     missingok
#     notifempty
#     create 0640 deploy deploy
#     postrotate
#         systemctl reload myapp > /dev/null 2>&1 || true
#     endscript
# }
```

| Directive | Meaning |
|---|---|
| `daily`/`weekly` | Rotation frequency |
| `rotate 14` | Keep 14 old versions |
| `compress` | gzip old logs |
| `delaycompress` | Don't compress the most recent rotated file (in case app still has it open) |
| `missingok` | Don't error if log file doesn't exist |
| `notifempty` | Don't rotate if log is empty |
| `postrotate ... endscript` | Command to run after rotation (e.g., signal app to reopen log file) |

---

## 7. Command Syntax

```bash
free [-h]
df [-h] [-i]
du [-sh] PATH
vmstat [INTERVAL] [COUNT]
iostat [-x] [INTERVAL]
journalctl [OPTIONS]
logrotate [-f] CONFIG_FILE
tail [-f] [-n LINES] FILE
```

---

## 8. Command Breakdown

### `free`

| What it does | Display memory and swap usage |
|---|---|
| **Syntax** | `free [-h] [-s SECONDS]` |
| **Options** | `-h` human-readable; `-s N` repeat every N seconds |
| **Examples** | `free -h`; `watch -n 2 free -h` (live updating view) |
| **Production use case** | Quick check for memory pressure during an incident — high "used" with low "available" and non-zero swap usage indicates a real memory problem |
| **Troubleshooting** | High `used` but high `available` too = normal (cache); high `used` AND low `available` AND `swap used > 0` = genuine memory pressure, investigate which process (`ps aux --sort=-%mem`) |

### `df`

| What it does | Report filesystem disk space usage |
|---|---|
| **Syntax** | `df [-h] [-i] [PATH]` |
| **Options** | `-h` human-readable; `-i` inodes instead of blocks (Module 02) |
| **Examples** | `df -h`; `df -h /var/lib/docker` |
| **Production use case** | First command in any "disk full" alert |
| **Troubleshooting** | 100% usage but `du` doesn't account for it → check for deleted-but-open files: `lsof +L1` or `lsof | grep deleted` |

### `du`

| What it does | Report disk usage of files/directories |
|---|---|
| **Syntax** | `du [-s] [-h] PATH` |
| **Options** | `-s` summary (don't recurse into subdirs in output); `-h` human-readable; `--max-depth=N` limit recursion depth |
| **Examples** | `du -sh /var/log/*`; `du -h --max-depth=1 /var/lib/docker \| sort -rh` |
| **Production use case** | Finding what's consuming disk space after a `df -h` alert |

### `vmstat`

| What it does | Report virtual memory, process, CPU, and I/O statistics |
|---|---|
| **Syntax** | `vmstat [INTERVAL [COUNT]]` |
| **Examples** | `vmstat 1 10` (10 samples, 1 second apart) |
| **Production use case** | Quickly distinguishing CPU-bound (`r` column high, `us`/`sy` high) vs I/O-bound (`wa` high) vs memory-pressured (`si`/`so` non-zero) systems |

### `journalctl` (revisited for monitoring)

| What it does | Query systemd journal — covered in Module 10, here used for cross-service incident investigation |
|---|---|
| **Examples** | `journalctl --since "10 min ago" -p err` (all errors across all services in the last 10 minutes — great for "what happened around the time of the alert") |

### `logrotate`

| What it does | Rotate, compress, and clean up log files |
|---|---|
| **Syntax** | `logrotate [-f] [-d] CONFIG_FILE` |
| **Options** | `-f` force rotation now (testing); `-d` debug/dry-run |
| **Examples** | `sudo logrotate -f /etc/logrotate.d/myapp` (manually trigger, useful for testing config) |
| **Production use case** | Normally run automatically via `/etc/cron.daily/logrotate` or a systemd timer — manual runs are mainly for testing new configs |
| **Troubleshooting** | Logs not rotating → check `/var/lib/logrotate/status` for last-run timestamps, and verify the cron/timer is actually running |

### `tail -f`

| What it does | Follow a file's new content in real time (covered in Module 03, here for live log-watching) |
|---|---|
| **Examples** | `tail -f /var/log/nginx/access.log`; `tail -f /var/log/nginx/access.log \| grep " 5[0-9][0-9] "` (live-watch for 5xx errors) |

---

## 9. Real-World Examples

```bash
# Quick system health snapshot (run this first in any incident)
echo "=== Memory ==="; free -h
echo "=== Disk ==="; df -h
echo "=== Load ==="; uptime
echo "=== Top processes by memory ==="; ps aux --sort=-%mem | head -6
echo "=== Recent errors ==="; journalctl -p err --since "30 minutes ago" --no-pager | tail -20

# Find what's filling up disk
du -sh /var/log/* /var/lib/docker/* 2>/dev/null | sort -rh | head -10

# Manually rotate and compress a large log file without restarting the app
cp /var/log/myapp/app.log /var/log/myapp/app.log.bak
> /var/log/myapp/app.log    # truncate (NOT rm - the app's file descriptor stays valid)
gzip /var/log/myapp/app.log.bak

# Live-tail Docker container logs
docker logs -f --tail 100 mycontainer

# Check Docker's disk usage and clean up unused resources
docker system df
docker system prune -af --volumes   # CAUTION: removes all unused images/containers/volumes
```

---

## 10. Production Use Cases

1. **Disk-full prevention**: monitoring `df -h` thresholds (alerting at 80%/90%) and ensuring `logrotate` is correctly configured for all services, including Docker's own logs (`/var/lib/docker/containers/*/*-json.log` can grow unbounded without `max-size`/`max-file` log driver options).
2. **Incident timeline reconstruction**: `journalctl --since "X" --until "Y"` across all units to build a timeline of what happened during an outage.
3. **Memory leak detection**: tracking `available` memory and per-process RSS over time (via monitoring tools) to catch gradual leaks before OOM kills occur.
4. **Centralized logging**: shipping `journald`/container logs to ELK/Loki/CloudWatch so logs survive container/instance termination and are searchable across the fleet.
5. **Capacity planning**: `vmstat`/`iostat` trends over weeks inform when to scale up instance types or add disk capacity.

---

## 11. Common Mistakes

1. **`rm`-ing an open log file to free space** — the disk space isn't actually freed until the process closes the file descriptor (use `> file.log` to truncate instead, or restart/reload the app).
2. **Not configuring Docker log rotation** (`--log-opt max-size=10m --log-opt max-file=3`) — default `json-file` driver logs can grow unbounded and fill the host disk.
3. **Confusing `free`'s "free" column with "available"** — leads to false alarms about memory pressure.
4. **Logging to files inside containers** instead of stdout/stderr — logs are lost on container removal and bypass centralized log collection.
5. **Not setting up persistent `journald` storage** — logs lost on reboot, hampering post-incident investigation of crashes that caused a reboot.
6. **Ignoring `wa` (I/O wait) in `vmstat`/`top`** — high I/O wait often masquerades as "slow app" when the real issue is disk/network storage latency.

---

## 12. Best Practices

- Configure `logrotate` for ALL custom application logs, with `compress`, sensible `rotate N`, and `notifempty`.
- Set Docker container log limits: `--log-opt max-size=10m --log-opt max-file=3` (or configure globally in `/etc/docker/daemon.json`).
- Applications should log to stdout/stderr (12-factor) — let the platform handle collection/rotation.
- Set up alerting on disk usage (`df`), memory `available`, and load average BEFORE they become incidents.
- Use `journalctl --since`/`--until` to scope log queries — avoids overwhelming output.
- Centralize logs (ELK/Loki/CloudWatch) for anything beyond a single server — local logs disappear with the instance/container.

---

## 13. Security Considerations

- **Log sensitive data carefully**: never log passwords, API keys, full credit card numbers, or PII in plaintext — logs are often less access-controlled than the systems they describe.
- **`/var/log/auth.log`/`/var/log/secure`**: monitor for repeated failed SSH/sudo attempts (potential brute-force) — `fail2ban` (Module 13) automates this.
- **Log integrity**: centralized/immutable logging (shipping logs off-host immediately) prevents an attacker who compromises a host from covering their tracks by deleting local logs.
- **Access control on log files**: `/var/log/` files often contain sensitive operational details — restrict read access appropriately (`adm` group on Debian/Ubuntu).

---

## 14. Hands-on Labs

### Lab 1 (Beginner): System Health Snapshot

**Objective:** Practice the core monitoring commands and interpret output.

**Steps:**
```bash
free -h
df -h
du -sh /var/log/* 2>/dev/null | sort -rh | head -5
uptime
vmstat 1 3
journalctl --since "1 hour ago" -p err --no-pager | tail -10
```

**Expected Output:** A snapshot of memory, disk, load, and recent errors. Note the `available` memory figure and any filesystems above 80% usage.

---

### Lab 2 (Intermediate): Configure and Test Log Rotation

**Objective:** Set up `logrotate` for a custom application log and verify it works.

**Steps:**
```bash
sudo mkdir -p /var/log/myapp
sudo touch /var/log/myapp/app.log
sudo chmod 644 /var/log/myapp/app.log

# Generate some log content
for i in {1..1000}; do echo "$(date) - log entry $i" | sudo tee -a /var/log/myapp/app.log > /dev/null; done
ls -lh /var/log/myapp/

# Create logrotate config
sudo tee /etc/logrotate.d/myapp > /dev/null << 'EOF'
/var/log/myapp/*.log {
    size 10k
    rotate 3
    compress
    missingok
    notifempty
    create 0644 root root
}
EOF

# Force rotation (testing)
sudo logrotate -f /etc/logrotate.d/myapp
ls -lh /var/log/myapp/

# Add more content and rotate again
for i in {1..1000}; do echo "$(date) - more entries $i" | sudo tee -a /var/log/myapp/app.log > /dev/null; done
sudo logrotate -f /etc/logrotate.d/myapp
ls -lh /var/log/myapp/
```

**Expected Output:** After forced rotation, you should see `app.log`, `app.log.1`, and (after second rotation) `app.log.1` becomes `app.log.2.gz` while a new `app.log.1` appears. After 3 rotations, the oldest is deleted (`rotate 3`).

**Troubleshooting:** If files aren't compressing, verify `gzip` is installed; if rotation doesn't trigger, check the `size` threshold was actually exceeded (`ls -lh`).

---

### Lab 3 (Advanced): Diagnose a Simulated Disk-Full Incident

**Objective:** Simulate and resolve a disk-full scenario using the diagnostic flow.

**Steps:**
```bash
mkdir -p ~/labs/disk-incident && cd ~/labs/disk-incident

# Simulate runaway log growth
mkdir -p logs
for i in {1..5}; do
  yes "This is a verbose debug log line that simulates an application logging too much data" | head -100000 > "logs/app-$i.log"
done

du -sh logs/
du -sh logs/* | sort -rh

# Identify the largest files
find logs/ -type f -printf '%s %p\n' | sort -rn | head -5

# "Resolve": truncate instead of delete (simulating a log file the app has open)
> logs/app-1.log
du -sh logs/

# Compress the rest instead of deleting (preserves data, frees space)
gzip logs/app-2.log logs/app-3.log
du -sh logs/

# Cleanup
rm -rf ~/labs/disk-incident
```

**Expected Output:** `du -sh` shows total size before/after; truncation of `app-1.log` immediately frees its space (file still exists, size 0); `gzip` significantly reduces size of the other files while preserving content.

**Troubleshooting:** In a REAL incident with an open file descriptor, `rm` would not free space until the holding process exits/reopens the file — `lsof | grep deleted` reveals such "phantom" disk usage.

---

## 15. Mini Assignments

1. Write a one-liner that prints the top 5 directories under `/var` by disk usage.
2. Explain why `free`'s "available" column can be much higher than "free", and why this matters for monitoring alerts.
3. Write a `logrotate` config for `/var/log/myapp/*.log` that rotates daily, keeps 7 days, compresses, and reloads the `myapp` systemd service after rotation.
4. Research: what Docker daemon configuration (`/etc/docker/daemon.json`) options control container log rotation, and what are sensible defaults?

---

## 16. Quiz Questions

1. **Why shouldn't you use `rm` to free space from a log file that's actively being written to by a running process?**
   <details><summary>Answer</summary>On Linux, deleting a file (`rm`) only removes its directory entry — if a process still has the file open (a file descriptor referencing it), the underlying disk blocks remain allocated until that process closes or is restarted. The disk space isn't actually freed, leading to "phantom" usage where `df` shows the space as used but `du` can't find the file. Truncating (`> file.log`) frees the space immediately while keeping the file descriptor valid.</details>

2. **What's the difference between `free`'s "free" and "available" columns?**
   <details><summary>Answer</summary>"free" is memory not used for anything, including disk cache. "available" is an estimate of memory available for new applications WITHOUT swapping, including reclaimable cache/buffers. "available" is the more meaningful figure for assessing memory pressure.</details>

3. **What does a high `wa` (I/O wait) percentage in `vmstat`/`top` indicate?**
   <details><summary>Answer</summary>The CPU is spending significant time idle while waiting for I/O operations (disk/network) to complete — indicating an I/O bottleneck (slow disk, network storage latency, etc.) rather than a CPU-bound problem.</details>

4. **What is the 12-factor app principle regarding logging, and why does it matter for containers?**
   <details><summary>EAnswer</summary>Applications should treat logs as event streams written to stdout/stderr, not manage log files themselves. This matters for containers because container filesystems are ephemeral — files written inside a container are lost when it's removed. Writing to stdout/stderr lets the container runtime/orchestrator capture and route logs (to files, log aggregators, etc.) consistently.</details>

5. **What does `logrotate`'s `delaycompress` directive do, and why is it useful?**
   <details><summary>Answer</summary>It delays compression of the most recently rotated log file by one rotation cycle. This is useful because some applications continue writing to the old (rotated) file handle briefly after rotation (until they're signaled to reopen) — `delaycompress` avoids compressing a file that might still receive writes.</details>

---

## 17. Interview Questions

1. **Q: A production server's disk usage hit 95% and alerts fired. Walk through your investigation and remediation.**
   **A:** First, `df -h` to identify which filesystem/mount is full. Then `du -sh /path/* | sort -rh | head` (drilling down recursively) to find the largest consumers — commonly `/var/log` (unrotated logs) or `/var/lib/docker` (images, container logs, volumes). For logs: check if `logrotate` is configured and running for the offending logs; if a specific file is huge and actively written, truncate it (`> file.log`) rather than `rm` to free space immediately without breaking the writing process, then fix the rotation config. For Docker: `docker system df` to see breakdown, `docker system prune` (carefully, after confirming what's safe to remove) to clean unused images/containers/volumes, and configure `--log-opt max-size`/`max-file` to prevent recurrence. Finally, I'd set up monitoring/alerting at a lower threshold (e.g., 80%) to catch this earlier next time, and consider increasing disk size or moving logs to a separate volume if this is a recurring pattern.

2. **Q: How would you verify that `journald` logs persist across reboots, and why might this matter for debugging a crash that caused a reboot?**
   **A:** By default, `journald` may store logs in `/run/log/journal/` (tmpfs, volatile — lost on reboot) unless `/var/log/journal/` exists, in which case it stores them persistently. Check with `journalctl --list-boots` — if only the current boot's logs are available, persistent storage likely isn't configured. To enable: `sudo mkdir -p /var/log/journal && sudo systemctl restart systemd-journald`. This matters because if a crash CAUSES a reboot (kernel panic, OOM-triggered reboot, etc.), the logs leading up to that crash are exactly what you need to diagnose the root cause — if they're only in volatile storage, they're gone after the reboot, leaving you unable to investigate.

3. **Q: Your monitoring shows a Node.js container's memory usage steadily climbing over days until it gets OOM-killed and restarts. How would you investigate, both at the container/Linux level and application level?**
   **A:** At the Linux/container level: `docker stats` or `kubectl top pod` over time to confirm the trend and current limits; `cat /sys/fs/cgroup/memory/.../memory.stat` (or v2 equivalent) for detailed memory breakdown (cache vs RSS vs anonymous memory) — distinguishing real leaks from reclaimable cache being counted against the limit. At the application level: enable Node.js heap profiling (`--inspect`, heap snapshots via `node --inspect` + Chrome DevTools, or `clinic.js`/`0x`) to identify what's accumulating — common culprits include unbounded caches, event listener leaks, or unclosed database connections/timers. I'd also check application logs around the OOM-kill timestamps (`dmesg | grep -i "killed process"` on the host, or `kubectl describe pod` for `OOMKilled` events) to correlate with specific traffic patterns or operations.

4. **Q: Explain the relationship between Docker's default `json-file` logging driver and host disk usage, and how you'd prevent it from causing problems.**
   **A:** By default, Docker's `json-file` driver writes each container's stdout/stderr to a JSON file on the host (`/var/lib/docker/containers/<id>/<id>-json.log`) with NO size limit or rotation by default in older configurations — a chatty container can fill the host's disk over time. To prevent this: configure `--log-opt max-size=10m --log-opt max-file=3` per container (or set defaults in `/etc/docker/daemon.json` under `"log-driver"` and `"log-opts"`), which caps each log file at 10MB and keeps at most 3 rotated files (~30MB max per container). For production, often better to use a centralized logging driver (`awslogs`, `gelf`, `fluentd`) that ships logs off-host entirely, removing local disk pressure as a concern.

5. **Q: What's the difference between monitoring "load average" and "CPU utilization %", and why might a server have a load average higher than its CPU core count without high CPU usage?**
   **A:** CPU utilization % measures how busy the CPU is executing instructions. Load average represents the average number of processes that are either running OR waiting for resources (including I/O, in `D` state) over 1/5/15-minute windows. A server can have a load average exceeding its core count due to processes blocked on disk/network I/O (`D` state) rather than CPU contention — `top`/`vmstat`'s `wa` (I/O wait) column would be elevated in this case while CPU `us`/`sy` remain low. This is why load average alone is insufficient — it should be interpreted alongside `vmstat`'s `r` (runnable) vs `b` (blocked) process counts and I/O wait percentage.

---

## 18. Advanced Topics

- **`sar`/`sysstat`**: Historical performance data collection (`sar -u`, `sar -r`, `sar -d`) for trend analysis.
- **`/proc/meminfo`, `/proc/loadavg`, `/proc/stat`**: Raw kernel interfaces that `free`/`uptime`/`top` parse — useful for writing custom monitoring scripts.
- **Prometheus node_exporter**: Exposes these same Linux metrics in a format Prometheus scrapes — the modern standard for infrastructure monitoring.
- **ELK/EFK stack and Loki**: Centralized log aggregation architectures for containerized environments.
- **cgroup memory accounting nuances**: why `docker stats` memory usage can include page cache, making it look higher than the application's actual heap usage.

---

## 19. Summary

- Logs live in `/var/log/` (flat files) and `journald` (structured, queried via `journalctl`); `logrotate` prevents unbounded growth.
- `free`, `df`, `du`, `vmstat`, `iostat` are the core resource-monitoring toolkit — know what "available" memory and "I/O wait" actually mean.
- Disk-full incidents are common and usually traceable to logs (app or Docker) — truncate, don't `rm`, open files.
- The 12-factor logging principle (stdout/stderr) underlies container/Kubernetes logging architectures.
- These Linux fundamentals map directly onto Prometheus/Grafana, CloudWatch, and ELK/Loki in production monitoring stacks.

**Connects To:**
- **Docker** → Logging drivers, log size limits, `docker system df`/`prune` (Module 16).
- **Kubernetes** → Pod log collection, `kubectl logs`, log aggregation via DaemonSets (Module 17).
- **AWS** → CloudWatch Logs/Metrics, CloudWatch agent (Module 18).
- **Production Ops** → Monitoring setup, alerting thresholds, incident response (Module 20).

**Previous module:** [Module 10 — systemd and Services](../module-10-systemd-and-services/README.md) | **Next module:** [Module 12 — SSH and Remote Access](../module-12-ssh-and-remote-access/README.md)
