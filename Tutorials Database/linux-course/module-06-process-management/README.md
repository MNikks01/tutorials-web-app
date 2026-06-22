# Module 06: Process Management

> **Module focus:** Processes, the process lifecycle, signals, scheduling, and how Docker containers and Kubernetes pods are — fundamentally — just Linux processes with extra isolation.

---

## 1. Introduction

A **process** is a running instance of a program — it has its own memory space, file descriptors, and execution state. Everything you run (`node server.js`, `nginx`, `docker`, even the shell itself) is a process. Understanding processes is essential because **a Docker container is not a separate "thing" — it's one or more Linux processes** running with namespace isolation and cgroup resource limits.

---

## 2. Why This Topic Matters

- **"Why is my container restarting in a CrashLoopBackOff?"** — usually answerable by understanding process exit codes and PID 1 behavior.
- **Zombie/defunct processes** in containers — a classic issue when an app spawns child processes without reaping them (PID 1 problem).
- **Memory leaks and OOM kills** — `ps`/`top`/`htop` are how you spot a Node.js process consuming runaway memory before Kubernetes OOM-kills the pod.
- **Graceful shutdown** — Kubernetes sends `SIGTERM` before `SIGKILL` during pod termination; your Node.js app must handle `SIGTERM` to close DB connections cleanly.
- **`npm start` running forever in foreground** vs **daemonizing** — understanding process states (foreground/background, sessions) is foundational to systemd (Module 10).

---

## 3. Theory

### 3.1 The Process Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Created: fork()
    Created --> Ready: execve() loads program
    Ready --> Running: scheduled on CPU
    Running --> Ready: time slice expires (preemption)
    Running --> Waiting: blocks on I/O (disk/network)
    Waiting --> Ready: I/O completes
    Running --> Zombie: exit() called
    Zombie --> [*]: parent calls wait() (reaped)
```

### 3.2 Process States (as shown by `ps`/`top`)

| State | Symbol | Meaning |
|---|---|---|
| Running | `R` | Currently executing or ready to run |
| Sleeping (interruptible) | `S` | Waiting for an event (most idle processes) |
| Sleeping (uninterruptible) | `D` | Waiting for I/O, cannot be interrupted (often disk) |
| Stopped | `T` | Suspended (e.g., via `Ctrl+Z` / `SIGSTOP`) |
| Zombie | `Z` | Finished execution, but parent hasn't called `wait()` to read its exit status |

### 3.3 Parent-Child Relationships, PPID, and PID 1

Every process (except PID 1) has a **parent**. `fork()` creates a child as a copy of the parent; `execve()` replaces the child's memory with a new program. When a process exits, its parent should call `wait()`/`waitpid()` to "reap" it and retrieve its exit code — until then, the process is a **zombie**.

**PID 1** is special: it's the first process started by the kernel (`systemd` on most modern distros, or directly your app in minimal Docker containers). PID 1 has unique responsibilities:
- It becomes the parent of any **orphaned** processes (whose original parent died) — must reap them.
- The kernel does NOT apply default signal handlers to PID 1 — if your app is PID 1 and doesn't explicitly handle `SIGTERM`, `kill` (without `-9`) might not stop it!

This is **the** classic "Docker zombie process problem" — covered in depth in Module 16.

---

## 4. Internal Working

### 4.1 `fork()` + `execve()` — How New Processes Are Born

```mermaid
sequenceDiagram
    participant Bash
    participant Kernel
    participant Child

    Bash->>Kernel: fork()
    Kernel-->>Bash: returns child PID (e.g. 4521)
    Kernel-->>Child: returns 0 (this IS the child)
    Child->>Kernel: execve("/usr/bin/node", ["server.js"])
    Kernel->>Child: replaces process image with node binary
    Note over Child: Now running as `node server.js`
    Bash->>Kernel: waitpid(4521) [if foreground]
```

`fork()` duplicates the calling process (copy-on-write — memory pages are shared until written to, for efficiency). `execve()` then replaces the (child) process's program code/memory with a new executable, but **keeps the same PID**.

### 4.2 Signals — Asynchronous Process Communication

Signals are how the kernel/other processes communicate events to a process.

| Signal | Number | Default Action | Common Use |
|---|---|---|---|
| `SIGHUP` | 1 | Terminate (or reload, by convention) | "Reload config" for many daemons (nginx, sshd) |
| `SIGINT` | 2 | Terminate | Ctrl+C |
| `SIGKILL` | 9 | Terminate (cannot be caught/ignored) | Force kill — last resort |
| `SIGTERM` | 15 | Terminate | **Graceful shutdown request** — default for `kill` and Docker/K8s stop |
| `SIGSTOP` | 19 | Stop process (cannot be caught) | Pause (Ctrl+Z related) |
| `SIGCONT` | 18 | Resume | Resume a stopped process |
| `SIGCHLD` | 17 | Ignored | Sent to parent when a child exits — used for reaping |
| `SIGUSR1`/`SIGUSR2` | 10/12 | Terminate (default) | App-defined custom signals (e.g., trigger log rotation) |

```mermaid
flowchart LR
    A["kill -TERM <pid>  (graceful)"] --> B["Process catches SIGTERM"]
    B --> C["Close DB connections,<br/>finish in-flight requests"]
    C --> D["exit(0)"]

    E["kill -KILL <pid>  (force)"] --> F["Kernel immediately terminates<br/>process - no cleanup possible"]
```

**This is EXACTLY what happens during a Kubernetes pod termination**: K8s sends `SIGTERM`, waits up to `terminationGracePeriodSeconds` (default 30s), then sends `SIGKILL` if the process hasn't exited.

### 4.3 The Linux Scheduler

The **Completely Fair Scheduler (CFS)** is the default Linux process scheduler. It aims to give each process a "fair" share of CPU time, weighted by **niceness** (priority, -20 to +19, lower = higher priority). Multi-core systems run multiple processes truly in parallel; on a single core, the scheduler rapidly switches between processes (context switching), creating the illusion of parallelism.

```mermaid
flowchart TB
    CFS["CFS Scheduler"]
    CFS -->|"vruntime-based fairness"| P1["Process A (nice 0)"]
    CFS -->|"vruntime-based fairness"| P2["Process B (nice 0)"]
    CFS -->|"gets less CPU time"| P3["Process C (nice 10)"]
    CFS -->|"gets more CPU time"| P4["Process D (nice -10)"]
```

In containers, **cgroups CPU limits** (`--cpus=0.5` in Docker, `resources.limits.cpu` in K8s) work by constraining how much CPU time the scheduler grants to processes in that cgroup — directly building on this scheduling mechanism (full detail in Module 16).

---

## 5. Visual Diagrams

### 5.1 Docker Container = Process Tree on the Host

```mermaid
flowchart TB
    subgraph Host["Host Process Tree (visible via ps -ef on host)"]
        SYSTEMD["systemd (PID 1)"]
        DOCKERD["dockerd"]
        CONTAINERD["containerd-shim"]
        SYSTEMD --> DOCKERD --> CONTAINERD --> NODEPROC["node server.js<br/>(PID 4521 on host,<br/>PID 1 INSIDE the container)"]
    end
```

A container process is a **regular process visible in the host's `ps -ef`** — it just has a different PID *namespace* view from the inside (where it appears as PID 1). This is the crux of "containers are not VMs."

### 5.2 Foreground vs Background Jobs

```mermaid
flowchart LR
    A["node server.js"] -->|"runs in foreground,<br/>blocks terminal"| B["Terminal occupied"]
    C["node server.js &"] -->|"runs in background"| D["Terminal free,<br/>job control via jobs/fg/bg"]
    E["nohup node server.js &"] -->|"survives terminal close"| F["Detached process"]
    G["systemd service"] -->|"managed, auto-restart,<br/>logs to journal"| H["Production-grade<br/>(Module 10)"]
```

---

## 6. Detailed Explanations

### 6.1 Foreground, Background, and Job Control

```bash
node server.js          # foreground - blocks the shell
node server.js &        # background - shell prompt returns immediately
jobs                      # list background jobs
fg %1                     # bring job 1 to foreground
bg %1                     # resume a stopped job in background
Ctrl+Z                    # suspend foreground job (SIGTSTP)
Ctrl+C                    # terminate foreground job (SIGINT)
disown %1                 # detach job from shell (survives shell exit)
nohup node server.js &     # ignore SIGHUP (survives terminal close), output to nohup.out
```

**Production reality check:** None of these (`&`, `nohup`, `disown`) are appropriate for production services — they don't restart on crash, don't manage logs properly, and don't start on boot. **Use systemd** (Module 10) or a process manager like **PM2** (Module 15) for real deployments. These job-control basics are important for understanding *why* those tools exist.

### 6.2 Process Priorities: `nice` and `renice`

```bash
nice -n 10 ./heavy-script.sh     # start a process with lower priority (nicer to others)
renice -n 5 -p 1234                # change priority of running process 1234
```

Range: -20 (highest priority) to +19 (lowest). Only root can set negative (higher-priority) values.

### 6.3 Understanding `ps` Output Columns

```bash
ps aux
# USER  PID  %CPU %MEM    VSZ   RSS TTY  STAT START   TIME COMMAND
# node  4521  2.3  4.1  912344 84212 ?    Sl   09:00   1:23 node server.js
```

| Column | Meaning |
|---|---|
| `PID` | Process ID |
| `%CPU` / `%MEM` | CPU/memory usage |
| `VSZ` | Virtual memory size (includes shared libs, unmapped) |
| `RSS` | Resident Set Size — actual physical RAM used (more meaningful for "is this leaking memory") |
| `TTY` | Controlling terminal (`?` = none, e.g., daemon/container) |
| `STAT` | Process state (R/S/D/Z/T) + modifiers (`s`=session leader, `l`=multithreaded, `+`=foreground group) |
| `START`/`TIME` | Start time / cumulative CPU time used |

---

## 7. Command Syntax

```bash
ps [OPTIONS]
top [OPTIONS]
htop
kill [-SIGNAL] PID
killall [-SIGNAL] NAME
pkill [OPTIONS] PATTERN
pgrep [OPTIONS] PATTERN
nice [-n N] COMMAND
renice [-n N] -p PID
jobs
fg / bg
nohup COMMAND
wait [PID]
```

---

## 8. Command Breakdown

### `ps`

| What it does | Snapshot of currently running processes |
|---|---|
| **Syntax** | `ps [OPTIONS]` |
| **Options** | `aux` (BSD style: all processes, user-oriented, no TTY restriction); `-ef` (UNIX style: full format with PPID); `--sort=-%mem` sort by memory descending; `-o` custom columns (`ps -eo pid,ppid,cmd,%mem,%cpu`) |
| **Examples** | `ps aux \| grep node`; `ps -ef --forest` (tree view showing parent-child); `ps -eo pid,ppid,user,%mem,cmd --sort=-%mem \| head` |
| **Production use case** | First command to run when investigating high CPU/memory: `ps aux --sort=-%mem \| head -10` immediately shows the top memory consumers |
| **Troubleshooting** | A process in `D` state (uninterruptible sleep) that persists usually indicates a hung disk/NFS I/O — cannot even be killed with `-9` until the I/O completes or the device responds |

### `top` / `htop`

| What it does | Real-time, continuously updating process viewer |
|---|---|
| **Syntax** | `top`; `htop` (enhanced, often needs `apt install htop`) |
| **Options (top)** | Press `M` (sort by memory), `P` (sort by CPU), `k` (kill a process), `1` (per-CPU core breakdown), `q` (quit) |
| **Options (htop)** | Mouse-clickable, color-coded, tree view (`F5`), search (`F3`), kill (`F9`) |
| **Examples** | `top -b -n 1 \| head -20` (one-shot, scriptable output, useful in cron/health checks) |
| **Production use case** | Live debugging during a CPU spike incident — `top` shows immediately which process is consuming CPU, its PID, and trend |
| **Troubleshooting** | `top`'s load average (top-left) shown as 3 numbers (1/5/15 min averages) — a load average consistently higher than the number of CPU cores indicates the system is CPU-saturated |

### `kill`

| What it does | Sends a signal to a process by PID |
|---|---|
| **Syntax** | `kill [-SIGNAL] PID...` |
| **Options** | `-l` list all signal names; `-15`/`-TERM` (default, graceful); `-9`/`-KILL` (force); `-1`/`-HUP` (often "reload config") |
| **Examples** | `kill 4521` (sends SIGTERM); `kill -9 4521` (force kill); `kill -HUP $(pgrep nginx)` (reload nginx config) |
| **Production use case** | Gracefully restarting a hung Node.js process: `kill -TERM <pid>`, wait, check if it exited (`ps -p <pid>`), only `kill -9` if it doesn't respond after a reasonable timeout |
| **Troubleshooting** | `kill -9` should be a **last resort** — it gives the process zero chance to clean up (close DB connections, flush buffers, delete lock files), which can cause data corruption or orphaned resources |

### `killall` / `pkill` / `pgrep`

| What it does | Send signals to / find processes by **name** rather than PID |
|---|---|
| **Syntax** | `killall [-SIGNAL] NAME`; `pkill [-SIGNAL] PATTERN`; `pgrep [OPTIONS] PATTERN` |
| **Options** | `pgrep -l` (show name with PID); `pgrep -u USER` (filter by user); `pkill -f` (match against full command line, not just process name) |
| **Examples** | `pgrep -af node` (list all node processes with full command line); `pkill -f "node server.js"`; `killall -9 chrome` |
| **Production use case** | `pgrep -f "node.*server.js"` in health-check/restart scripts to find the app's PID without hardcoding it |
| **Troubleshooting** | `pkill`/`killall` matching too broadly (e.g., `pkill node` killing unrelated node processes on a shared host) — always verify with `pgrep` first, and use `-f` with specific patterns |

### `nice` / `renice`

| What it does | Set/change CPU scheduling priority |
|---|---|
| **Syntax** | `nice [-n ADJUSTMENT] COMMAND`; `renice [-n PRIORITY] -p PID` |
| **Examples** | `nice -n 19 ./batch-job.sh` (lowest priority — won't slow down interactive/critical processes); `renice -n -5 -p $(pgrep -f myapp)` (higher priority for a critical service, requires root for negative values) |
| **Production use case** | Running nightly backup/compression jobs with `nice -n 19` and `ionice -c3` so they don't compete with the live application for CPU/disk I/O |

### `jobs`, `fg`, `bg`, `nohup`, `wait`

| What it does | Shell job control for foreground/background processes |
|---|---|
| **Syntax** | `jobs [-l]`; `fg [%N]`; `bg [%N]`; `nohup COMMAND &`; `wait [PID]` |
| **Examples** | `long-script.sh & ; jobs ; fg %1`; `nohup npm start > app.log 2>&1 & disown` |
| **Production use case** | Mostly relevant for ad-hoc/manual operations or simple scripts; **production services should use systemd, not job control** |
| **Troubleshooting** | A backgrounded process tied to a terminal (`&` without `nohup`/`disown`) dies when the SSH session closes (`SIGHUP`) — the classic "I started it with `&` but it died when I disconnected" issue |

---

## 9. Real-World Examples

```bash
# Find the top 5 memory-consuming processes
ps aux --sort=-%mem | head -6

# Find all node processes with full command lines
pgrep -af node

# Gracefully restart a Node.js app manually (before learning systemd)
PID=$(pgrep -f "node server.js")
kill -TERM "$PID"
sleep 5
if kill -0 "$PID" 2>/dev/null; then
  echo "Still running, force killing"
  kill -9 "$PID"
fi

# View process tree to understand parent-child relationships
ps -ef --forest | head -30

# Check current load average and CPU count
uptime
nproc

# Demonstrate SIGTERM handling in Node.js (run this, then `kill -TERM <pid>`)
cat > /tmp/graceful.js << 'EOF'
process.on('SIGTERM', () => {
  console.log('Received SIGTERM, closing gracefully...');
  setTimeout(() => process.exit(0), 2000);
});
console.log('PID:', process.pid);
setInterval(() => {}, 1000); // keep process alive
EOF
node /tmp/graceful.js &
sleep 1
kill -TERM $!
wait
```

---

## 10. Production Use Cases

1. **Graceful shutdown handlers**: Node.js apps registering `process.on('SIGTERM', ...)` to drain in-flight HTTP requests and close DB connections before exiting — critical for zero-downtime Kubernetes rolling deploys.
2. **OOM (Out of Memory) investigation**: `dmesg | grep -i "killed process"` shows the kernel's OOM killer activity; cross-reference with `ps`/memory monitoring to identify the leaking process.
3. **Zombie process accumulation in containers**: An app that spawns subprocesses (`child_process.exec` in Node.js) without handling `SIGCHLD`/calling `wait()` accumulates zombies — visible as `<defunct>` in `ps`. Solution: use an init system like `tini` as PID 1 (Module 16).
4. **CPU throttling diagnosis**: A containerized app appears "slow" — `top` inside the container shows low CPU usage but the app is unresponsive — often caused by cgroup CPU **throttling** (the cgroup's CPU quota is being hit even though usage looks low when averaged).
5. **Process priority for batch jobs**: Database backups, log compression, and report generation run with `nice`/`ionice` to avoid impacting latency-sensitive production traffic.

---

## 11. Common Mistakes

1. **Reaching for `kill -9` immediately** — skips graceful shutdown, can corrupt data/leave locks.
2. **Running production services with `&` and `nohup`** instead of systemd/PM2 — no auto-restart, no proper logging, dies on various edge cases.
3. **Not handling `SIGTERM` in application code** — Kubernetes pods get force-killed after the grace period, causing dropped requests during deploys/scaling.
4. **Confusing `VSZ` with actual memory usage** — `VSZ` includes shared libraries and unmapped memory; `RSS` is closer to "real" usage, but even that overcounts shared memory across processes.
5. **`pkill`/`killall` with overly broad patterns** on shared/multi-tenant servers, killing unrelated processes.
6. **Ignoring zombie processes** assuming "they're harmless" — while individually lightweight, large numbers can exhaust the process table (`max user processes` / PID limits), causing `fork: Resource temporarily unavailable`.

---

## 12. Best Practices

- Always implement graceful shutdown (`SIGTERM` handler) in long-running services.
- Use `ps aux --sort=-%mem` / `--sort=-%cpu` as your first diagnostic step for resource issues.
- Reserve `kill -9` for processes that don't respond to `SIGTERM` after a reasonable timeout.
- Use `nice`/`ionice` for batch/background jobs that shouldn't compete with production traffic.
- In containers, run an init process (`tini`, `dumb-init`, or `docker run --init`) if your app spawns child processes, to properly reap zombies.
- Monitor process counts and zombie counts as part of standard health checks (`ps aux | awk '$8=="Z"' | wc -l`).

---

## 13. Security Considerations

- **Process isolation via namespaces** (PID namespace) means a containerized process can't see or signal host processes outside its namespace — fundamental to container security (Module 16).
- **Resource exhaustion attacks (fork bombs)**: `:(){ :|:& };:` — mitigated by `ulimit -u` (max user processes) and cgroup PID limits.
- **Privilege of `kill`**: a user can only signal processes they own (unless root) — `kill -9 <other-users-pid>` returns "Operation not permitted."
- **Information disclosure via `/proc`**: `ps aux` / `/proc/<pid>/cmdline` can expose secrets passed as command-line arguments (e.g., `mysql -p<password>`) — always use environment variables or config files for secrets, never CLI args.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Process Inspection Basics

**Objective:** Practice `ps`, `top`, and understanding process states.

**Steps:**
```bash
ps aux | head -10
ps aux --sort=-%mem | head -5
ps -ef --forest | head -20
top -b -n 1 | head -15
echo "Your shell's PID: $$"
ps -p $$ -o pid,ppid,cmd
```

**Expected Output:** You can identify your own shell process, its parent (likely `sshd` or a terminal emulator), and the top memory-consuming processes on the system.

**Troubleshooting:** If `htop` isn't installed, `sudo apt install htop` (or use `top`).

---

### Lab 2 (Intermediate): Signals and Graceful Shutdown

**Objective:** Observe how a process responds to different signals.

**Steps:**
```bash
# Create a Node.js script that handles SIGTERM gracefully but ignores SIGINT
cat > ~/labs/sig-test.js << 'EOF'
process.on('SIGTERM', () => {
  console.log('SIGTERM received - cleaning up...');
  setTimeout(() => { console.log('Exiting cleanly'); process.exit(0); }, 3000);
});
process.on('SIGINT', () => {
  console.log('SIGINT received - ignoring (try SIGTERM instead)');
});
console.log('Started with PID', process.pid);
setInterval(() => console.log('...running...'), 1000);
EOF

node ~/labs/sig-test.js &
PID=$!
sleep 2

# Try SIGINT (Ctrl+C equivalent) - should be ignored
kill -INT $PID
sleep 2

# Try SIGTERM - should trigger graceful shutdown
kill -TERM $PID
sleep 4

# Confirm process exited
ps -p $PID
```

**Expected Output:** After `SIGINT`, the process logs "ignoring" and keeps running. After `SIGTERM`, it logs "cleaning up," waits 3 seconds, then exits. The final `ps -p $PID` shows no such process.

**Troubleshooting:** If the process doesn't exit after `SIGTERM`, verify the script saved correctly — check for typos in `process.on`.

---

### Lab 3 (Advanced): Reproduce and Diagnose Zombie Processes

**Objective:** Create zombie processes and understand the PID 1 reaping problem.

**Steps:**
```bash
# Parent that forks a child but never wait()s for it
cat > ~/labs/zombie-maker.js << 'EOF'
const { spawn } = require('child_process');
const child = spawn('sleep', ['5']);
console.log('Spawned child PID:', child.pid);
// Intentionally NOT calling child.on('exit', ...) or any wait
setInterval(() => {}, 1000);
EOF

node ~/labs/zombie-maker.js &
PARENT_PID=$!

sleep 7   # wait for child (sleep 5) to finish but not be reaped

ps aux | grep -i defunct
ps --ppid $PARENT_PID

# Cleanup
kill -9 $PARENT_PID
```

**Expected Output:** After ~7 seconds, `ps aux | grep defunct` shows a `<defunct>` (zombie) process whose parent is your `zombie-maker.js`. Once the parent is killed, the zombie is reparented to PID 1 and reaped.

**Troubleshooting:** If you don't see a zombie, timing may be off — ensure you wait *longer* than the child's `sleep 5` before checking. This lab directly demonstrates why containerized Node.js apps that spawn subprocesses need either proper `wait()`/event handling or an init process like `tini`.

---

## 15. Mini Assignments

1. Write a one-liner using `ps` and `awk` to print only PID and command for processes owned by your user.
2. Explain what happens to a backgrounded (`&`) process when you close your SSH session, and how `nohup` changes this.
3. Write a small Node.js snippet that handles both `SIGTERM` and `SIGINT` to close an Express server gracefully (`server.close()`).
4. Research: what is `tini` and why is it commonly added as `ENTRYPOINT ["/sbin/tini", "--"]` in Dockerfiles?

---

## 16. Quiz Questions

1. **What's the difference between `SIGTERM` and `SIGKILL`?**
   <details><summary>Answer</summary>`SIGTERM` (15) is a polite request to terminate that a process can catch and handle (e.g., for cleanup) or ignore. `SIGKILL` (9) cannot be caught, blocked, or ignored — the kernel terminates the process immediately with no cleanup.</details>

2. **What is a zombie process, and how is it cleaned up?**
   <details><summary>Answer</summary>A zombie is a process that has exited but whose exit status hasn't been collected by its parent via `wait()`/`waitpid()`. It's cleaned up when the parent calls `wait()`, or if the parent dies, the zombie is reparented to PID 1 (init/systemd), which reaps it.</details>

3. **Why is `RSS` generally a more useful metric than `VSZ` for diagnosing memory issues?**
   <details><summary>Answer</summary>`VSZ` (virtual size) includes memory that's mapped but not necessarily backed by physical RAM (shared libraries, reserved-but-unused address space). `RSS` (resident set size) reflects actual physical RAM currently in use by the process, which is closer to what affects system memory pressure.</details>

4. **What signal does Kubernetes send first when terminating a pod, and what happens if the process doesn't exit in time?**
   <details><summary>Answer</summary>Kubernetes sends `SIGTERM` first, then waits up to `terminationGracePeriodSeconds` (default 30s). If the process hasn't exited by then, Kubernetes sends `SIGKILL`.</details>

5. **What does `nice -n 19` do, and who can set negative nice values?**
   <details><summary>Answer</summary>`nice -n 19` runs a process at the lowest scheduling priority (most "nice" to other processes — gets less CPU time when contended). Only root can set negative nice values (higher priority than default).</details>

---

## 17. Interview Questions

1. **Q: A Kubernetes pod running your Node.js app is stuck in `CrashLoopBackOff`. Walk me through your debugging process from a process-management perspective.**
   **A:** First, `kubectl logs <pod> --previous` to see why the previous instance exited — common causes include unhandled exceptions causing `process.exit(1)`, the app failing to bind to its port, or being OOM-killed (check `kubectl describe pod` for `OOMKilled` in the last state). If it's OOM, I'd check memory limits vs actual usage (`kubectl top pod`) and investigate for memory leaks using `ps`/heap snapshots. If the app exits immediately, I'd check if it's PID 1 and whether it's receiving/handling signals correctly, and verify the entrypoint command is correct (sometimes `CMD` vs `ENTRYPOINT` misconfigurations cause immediate exits).

2. **Q: Explain why implementing a `SIGTERM` handler in a Node.js Express app matters for zero-downtime deployments.**
   **A:** During a rolling deployment or pod scale-down, Kubernetes sends `SIGTERM` to signal the container should shut down, removes the pod from the Service's endpoints, but in-flight requests may still be arriving briefly. A `SIGTERM` handler should stop accepting new connections (`server.close()`), allow in-flight requests to complete (with a timeout), close database connections/queues cleanly, then `process.exit(0)`. Without this, Kubernetes sends `SIGKILL` after the grace period, abruptly terminating the process mid-request, potentially causing dropped responses or data inconsistency.

3. **Q: What is the "PID 1 problem" in Docker, and how do you solve it?**
   **A:** When a process runs as PID 1 inside a container, the kernel doesn't apply default signal dispositions — if the app doesn't explicitly handle `SIGTERM`, `docker stop` (which sends SIGTERM then SIGKILL after a timeout) may not gracefully stop it, and it may not reap zombie child processes it spawns. Solutions: (1) ensure the app explicitly handles `SIGTERM`/`SIGINT`; (2) use an init system as PID 1 — `docker run --init` (uses `tini`) or explicitly `ENTRYPOINT ["tini", "--", "node", "server.js"]` — which properly forwards signals and reaps zombies.

4. **Q: How would you investigate a server where `top` shows high load average but low CPU usage?**
   **A:** Load average in Linux includes processes in uninterruptible sleep (`D` state), typically waiting on disk/network I/O — not just CPU-bound processes. I'd run `ps aux | awk '$8 ~ /D/'` to find processes in `D` state, check `iostat`/`vmstat` for disk I/O wait percentages, and investigate slow disks, NFS mounts, or swap thrashing (check `free -h` for swap usage) as likely causes.

5. **Q: How does cgroup CPU limiting (used by Docker/Kubernetes) relate to the Linux process scheduler you've described?**
   **A:** The CFS (Completely Fair Scheduler) normally allocates CPU time fairly based on process priority (`nice` values translate to scheduler "weights"). cgroups add a layer on top: a cgroup can have a CPU **quota** (e.g., 50ms of CPU time per 100ms period = 0.5 CPU) — the kernel throttles all processes within that cgroup once they exhaust their quota for the period, regardless of their individual nice values. This is how `docker run --cpus=0.5` or Kubernetes `resources.limits.cpu: "500m"` are enforced — and why a containerized app can show "low average CPU%" while still being severely throttled in bursts.

---

## 18. Advanced Topics

- **`/proc/[pid]/` deep dive**: `status`, `maps` (memory mappings), `fd/` (open file descriptors), `cgroup` (which cgroups a process belongs to) — essential for advanced container debugging.
- **strace/ltrace**: Tracing system calls / library calls of a running process for deep debugging (`strace -p <pid>`).
- **Process namespaces**: How `unshare`/`nsenter` create/enter namespaces — the building blocks `runc` (Docker's low-level runtime) uses.
- **Real-time scheduling policies**: `SCHED_FIFO`/`SCHED_RR` for latency-critical applications (rare in typical web apps, common in embedded/trading systems).
- **`ulimit`**: Per-process resource limits (open files, max processes, memory) — `ulimit -a` to view, `/etc/security/limits.conf` for persistent config.

---

## 19. Summary

- Processes have a lifecycle (`fork` → `exec` → running → `exit` → reaped) and states (R/S/D/Z/T).
- **Signals** (`SIGTERM`, `SIGKILL`, `SIGHUP`, etc.) are the mechanism for controlling processes — graceful shutdown depends on handling `SIGTERM`.
- `ps`, `top`/`htop` are essential diagnostic tools; `kill`/`pkill`/`pgrep` manage processes by PID or name.
- **A Docker container is just a process (or process tree) on the host**, isolated via namespaces — there's no separate "container kernel" or "container CPU scheduler."
- The "PID 1 problem" and zombie processes are real, common issues in containerized Node.js applications.

**Connects To:**
- **Docker** → Containers ARE processes; PID 1, signal handling, and `tini`/`--init` directly apply (Module 16).
- **Kubernetes** → Pod termination lifecycle (`SIGTERM` → grace period → `SIGKILL`), `OOMKilled` status, `kubectl top` (Module 17).
- **CI/CD** → Build agents running long processes need proper signal handling for cancellable pipelines (Module 19).
- **Production Ops** → CPU/memory monitoring, zombie process detection, and graceful restarts are daily operational concerns (Module 20).

**Previous module:** [Module 05 — Users and Groups](../module-05-users-and-groups/README.md) | **Next module:** [Module 07 — Networking](../module-07-networking/README.md)
