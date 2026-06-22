# Module 10: systemd and Services

> **Module focus:** systemd — the modern Linux init system and service manager. Unit files, `systemctl`, `journalctl`, and how to run a Node.js app as a properly managed production service.

---

## 1. Introduction

systemd is the first process started by the Linux kernel (PID 1) on most modern distributions (Ubuntu, Debian, RHEL/CentOS/Amazon Linux, Fedora). It manages the entire lifecycle of services: starting them at boot, restarting them on failure, managing dependencies between services, and collecting their logs. If you've ever wondered "how do I make my Node.js app start automatically on server reboot, restart if it crashes, and have proper logs" — the answer is systemd.

---

## 2. Why This Topic Matters

- **Running production Node.js apps**: instead of `nohup node server.js &` (Module 06's anti-pattern), you create a systemd **unit file** that handles auto-restart, logging, resource limits, and boot-time startup.
- **`docker.service`, `nginx.service`, `sshd.service`** — every infrastructure component you manage on a Linux server is a systemd service.
- **Debugging "why didn't my service start"**: `systemctl status` and `journalctl` are the first commands for any service issue.
- **EC2/server provisioning**: cloud-init and deployment tooling create and enable systemd services as part of bootstrapping.
- Bridges directly into Module 11 (Logs and Monitoring) — `journalctl` IS the logging system for systemd services.

---

## 3. Theory

### 3.1 systemd's Role as PID 1

```mermaid
flowchart TB
    KERNEL["Linux Kernel"] --> SYSTEMD["systemd (PID 1)"]
    SYSTEMD --> A["sshd.service"]
    SYSTEMD --> B["docker.service"]
    SYSTEMD --> C["nginx.service"]
    SYSTEMD --> D["myapp.service<br/>(your Node.js app)"]
    SYSTEMD --> E["cron.service"]
    SYSTEMD --> F["systemd-journald<br/>(logging)"]
    SYSTEMD --> G["systemd-networkd<br/>(networking)"]
```

systemd replaced older init systems (SysV init, Upstart) and introduced: parallel service startup (faster boot), declarative unit files (vs imperative shell scripts), built-in dependency management, socket activation, and integrated logging (`journald`).

### 3.2 Units and Unit Types

A **unit** is a resource systemd manages. Common types:

| Unit type | Extension | Purpose |
|---|---|---|
| Service | `.service` | A long-running process (your Node.js app, nginx, docker) |
| Socket | `.socket` | A network/IPC socket (can trigger socket-activated start of a service) |
| Timer | `.timer` | Scheduled execution (modern alternative to cron) |
| Target | `.target` | A group of units (e.g., `multi-user.target` = "normal multi-user boot") |
| Mount | `.mount` | A filesystem mount point |

### 3.3 Service States and Lifecycle

```mermaid
stateDiagram-v2
    [*] --> inactive: not started
    inactive --> activating: systemctl start
    activating --> active: ExecStart succeeds
    active --> deactivating: systemctl stop
    deactivating --> inactive
    active --> failed: process exits with error<br/>and no further restart
    failed --> activating: Restart=on-failure<br/>(automatic)
    activating --> failed: ExecStart fails
```

---

## 4. Internal Working

### 4.1 Anatomy of a Unit File

```ini
# /etc/systemd/system/myapp.service
[Unit]
Description=My Node.js Application
After=network.target postgresql.service
Wants=postgresql.service

[Service]
Type=simple
User=deploy
Group=deploy
WorkingDirectory=/var/www/myapp/current
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=-/etc/myapp/env
StandardOutput=journal
StandardError=journal
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
```

```mermaid
flowchart TB
    subgraph Unit["myapp.service"]
        U["[Unit]<br/>Description, dependencies<br/>(After, Requires, Wants)"]
        S["[Service]<br/>How to run it<br/>(ExecStart, Restart, User, Env)"]
        I["[Install]<br/>When to enable it<br/>(WantedBy=multi-user.target)"]
    end
    U --> S --> I
```

### 4.2 `systemctl enable` vs `start` — A Critical Distinction

```mermaid
flowchart LR
    A["systemctl start myapp"] --> B["Starts the service NOW<br/>(does NOT survive reboot)"]
    C["systemctl enable myapp"] --> D["Creates symlink in<br/>/etc/systemd/system/multi-user.target.wants/<br/>(starts on FUTURE boots,<br/>does NOT start it now)"]
    E["systemctl enable --now myapp"] --> F["Both: starts now AND<br/>enables for future boots"]
```

`enable` creates a symlink from the target's `.wants/` directory to your unit file — this is how systemd knows to start it at boot, based on the `[Install]` section's `WantedBy=`.

### 4.3 `journald` — Centralized Logging

Every service's stdout/stderr (when `StandardOutput=journal`, the default) is captured by `systemd-journald` in a structured, indexed binary format, queryable via `journalctl`. This replaces the old pattern of each service writing its own log files to `/var/log/`.

```mermaid
flowchart LR
    A["myapp.service<br/>(stdout/stderr)"] --> J["systemd-journald"]
    B["nginx.service"] --> J
    C["sshd.service"] --> J
    J --> K["Binary journal files<br/>/var/run/log/journal/<br/>or /var/log/journal/ (persistent)"]
    K --> L["journalctl<br/>(query/filter/follow)"]
```

---

## 5. Visual Diagrams

### 5.1 Restart Policies Decision Flow

```mermaid
flowchart TD
    A["Process exits"] --> B{"Exit code?"}
    B -->|"0 (clean exit)"| C{"Restart=always?"}
    B -->|"non-zero"| D{"Restart=on-failure<br/>or always?"}
    C -->|Yes| E["Restart after RestartSec"]
    C -->|No| F["Stay stopped"]
    D -->|Yes| G{"StartLimitBurst<br/>exceeded?"}
    D -->|No| F
    G -->|No| E
    G -->|Yes| H["Enter 'failed' state<br/>(no more auto-restart)"]
```

### 5.2 Boot Sequence to Your App

```mermaid
sequenceDiagram
    participant Kernel
    participant systemd as systemd (PID 1)
    participant Network as network.target
    participant Postgres as postgresql.service
    participant App as myapp.service

    Kernel->>systemd: Start PID 1
    systemd->>Network: Bring up networking
    Network-->>systemd: Ready
    systemd->>Postgres: Start (After=network.target)
    Postgres-->>systemd: Ready
    systemd->>App: Start (After=postgresql.service)
    App->>App: ExecStart: node server.js
    Note over App: Listening on :3000
```

---

## 6. Detailed Explanations

### 6.1 Key `[Service]` Directives

| Directive | Meaning |
|---|---|
| `Type=simple` | (default) The process started by `ExecStart` IS the main process — most common for Node.js apps |
| `Type=forking` | The process forks and the parent exits; systemd tracks the child (older daemon style) |
| `Restart=on-failure` | Restart automatically if the process exits with non-zero status |
| `Restart=always` | Restart regardless of exit code (even clean exits) |
| `RestartSec=5` | Wait 5 seconds before restarting |
| `User=`/`Group=` | Run the service as a non-root user (security best practice) |
| `WorkingDirectory=` | Set CWD before running `ExecStart` |
| `Environment=`/`EnvironmentFile=` | Set environment variables (inline or from a file) |
| `LimitNOFILE=` | Max open file descriptors (important for high-connection Node.js apps) |

### 6.2 `After=` vs `Requires=` vs `Wants=`

- **`After=`**: ordering only — start this unit after that one, but doesn't create a dependency (the other unit might not even be present).
- **`Requires=`**: hard dependency — if the required unit fails/stops, this unit is stopped too.
- **`Wants=`**: soft dependency — try to start the wanted unit too, but don't fail this unit if it doesn't start.

In practice, `After=` + `Wants=` is the most common combination for "start after X, and try to ensure X is running, but don't be too strict."

---

## 7. Command Syntax

```bash
systemctl [start|stop|restart|reload|status|enable|disable] UNIT
systemctl daemon-reload
systemctl list-units [--type=service]
systemctl is-active UNIT
systemctl is-enabled UNIT
journalctl [-u UNIT] [-f] [-n LINES] [--since TIME] [-p PRIORITY]
```

---

## 8. Command Breakdown

### `systemctl`

| What it does | Control and inspect systemd units (services, etc.) |
|---|---|
| **Syntax** | `systemctl COMMAND [UNIT]` |
| **Options** | `start`/`stop`/`restart`/`reload`; `status` (show current state + recent logs); `enable`/`disable` (boot startup); `daemon-reload` (reload unit file definitions after editing); `--now` (combine enable+start or disable+stop) |
| **Examples** | `sudo systemctl start myapp`; `sudo systemctl enable --now myapp`; `sudo systemctl daemon-reload` (REQUIRED after editing a `.service` file); `systemctl status myapp` |
| **Production use case** | Deploying a new Node.js app: write the unit file, `daemon-reload`, `enable --now`, verify with `status` |
| **Troubleshooting** | "Failed to start: Unit not found" → check the unit file is in `/etc/systemd/system/` and run `daemon-reload`; service immediately "failed" → check `journalctl -u myapp -n 50` for the actual error |

### `journalctl`

| What it does | Query and follow systemd journal logs |
|---|---|
| **Syntax** | `journalctl [OPTIONS]` |
| **Options** | `-u UNIT` (filter by unit); `-f` (follow, like `tail -f`); `-n N` (last N lines); `--since "1 hour ago"` / `--since "2024-01-01"`; `-p err` (filter by priority: emerg/alert/crit/err/warning/notice/info/debug); `-r` (reverse, newest first); `-b` (since last boot) |
| **Examples** | `journalctl -u myapp -f` (live tail your app's logs); `journalctl -u myapp --since "10 minutes ago"`; `journalctl -p err -b` (all errors since boot) |
| **Production use case** | Debugging a crashed service: `systemctl status myapp` shows it's "failed", then `journalctl -u myapp -n 100 --no-pager` shows the actual stack trace/error that caused the crash |
| **Troubleshooting** | Journal taking too much disk space → `journalctl --vacuum-size=500M` or configure `SystemMaxUse=` in `/etc/systemd/journald.conf` |

### `systemctl daemon-reload`

| What it does | Reload systemd's configuration after unit files change |
|---|---|
| **Syntax** | `systemctl daemon-reload` |
| **Production use case** | ALWAYS required after creating/editing a `.service` file — otherwise `systemctl start` uses the OLD definition (a very common "I edited the file but nothing changed" gotcha) |

---

## 9. Real-World Examples

```bash
# Create a systemd service for a Node.js app
sudo tee /etc/systemd/system/myapp.service > /dev/null << 'EOF'
[Unit]
Description=My Node.js API
After=network.target

[Service]
Type=simple
User=deploy
WorkingDirectory=/var/www/myapp/current
ExecStart=/usr/bin/node server.js
Restart=on-failure
RestartSec=5
Environment=NODE_ENV=production
Environment=PORT=3000
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now myapp
systemctl status myapp
journalctl -u myapp -f

# Test auto-restart by killing the process
sudo systemctl status myapp | grep "Main PID"
sudo kill -9 <PID>
sleep 6
systemctl status myapp   # should show it restarted

# Reload nginx config without downtime
sudo nginx -t && sudo systemctl reload nginx
```

---

## 10. Production Use Cases

1. **Running Node.js apps as managed services**: replacing `pm2`/`nohup` with a systemd unit gives you boot-time startup, auto-restart, resource limits, and centralized logging without extra tooling (though PM2 has its own benefits — Module 15).
2. **Dependency ordering**: ensuring your app starts AFTER the database/Docker daemon is up (`After=postgresql.service docker.service`).
3. **Resource limiting**: `LimitNOFILE`, `MemoryMax`, `CPUQuota` directives constrain a service's resource usage — similar in spirit to Docker resource limits but at the host level.
4. **Graceful reload**: services like nginx support `systemctl reload` (sends `SIGHUP`, reloads config without dropping connections) vs `restart` (full stop/start).
5. **Timers replacing cron**: `.timer` units provide more flexible, loggable scheduled tasks than traditional crontab.

---

## 11. Common Mistakes

1. **Forgetting `systemctl daemon-reload`** after editing a unit file — changes don't take effect.
2. **Using `enable` without `start`** (or vice versa) and being confused why the service isn't running now / won't survive reboot.
3. **Running services as root** when not needed — `User=` directive should specify a non-privileged user.
4. **Not setting `Restart=on-failure`** — a crashed app stays down until manually restarted.
5. **Hardcoding secrets in `Environment=`** directives in unit files (world-readable by default in `/etc/systemd/system/`) — use `EnvironmentFile=` pointing to a file with restricted permissions (600), or a secrets manager.
6. **Confusing `restart` and `reload`** — `restart` causes a brief outage (process fully stops then starts); `reload` (if supported by the service) applies config changes without dropping the process/connections.

---

## 12. Best Practices

- Always run `daemon-reload` after unit file changes, then `restart` (not just `reload`, unless verified the service supports config reload).
- Use `Restart=on-failure` with `RestartSec` and consider `StartLimitIntervalSec`/`StartLimitBurst` to avoid restart loops hammering a broken service.
- Run services as dedicated non-root users (`User=deploy`).
- Use `EnvironmentFile=` (with restricted permissions) for secrets/config rather than inline `Environment=`.
- Set `StandardOutput=journal` / `StandardError=journal` (default) and rely on `journalctl` rather than custom file-based logging where possible.
- Use `systemctl status` and `journalctl -u` as your FIRST debugging steps for any service issue.

---

## 13. Security Considerations

- **`User=`/`Group=`**: never run application services as root — limits blast radius of a compromise.
- **`NoNewPrivileges=true`**, **`ProtectSystem=strict`**, **`PrivateTmp=true`**: systemd sandboxing directives that restrict what a service can access — similar in spirit to container security contexts.
- **File permissions on unit files**: unit files in `/etc/systemd/system/` are typically world-readable — never put secrets directly in `Environment=` lines; use `EnvironmentFile=` with `chmod 600`.
- **`journalctl` access**: logs may contain sensitive data — `journalctl` access is typically restricted to root/`adm` group members.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Create and Manage a Simple Service

**Objective:** Create a basic systemd service and practice the start/stop/status/enable lifecycle.

**Steps:**
```bash
# Create a simple long-running script
sudo mkdir -p /opt/myapp
sudo tee /opt/myapp/run.sh > /dev/null << 'EOF'
#!/bin/bash
while true; do
  echo "$(date): heartbeat"
  sleep 5
done
EOF
sudo chmod +x /opt/myapp/run.sh

# Create the unit file
sudo tee /etc/systemd/system/heartbeat.service > /dev/null << 'EOF'
[Unit]
Description=Heartbeat Test Service

[Service]
ExecStart=/opt/myapp/run.sh
Restart=always

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now heartbeat
systemctl status heartbeat
journalctl -u heartbeat -f --since "1 minute ago"
```

**Expected Output:** `systemctl status` shows "active (running)"; `journalctl -f` shows a new "heartbeat" line every 5 seconds.

**Troubleshooting:** If status shows "failed", run `journalctl -u heartbeat -n 20` to see the error (commonly a permissions issue on `run.sh` — verify `chmod +x`).

---

### Lab 2 (Intermediate): Node.js App as a systemd Service with Auto-Restart

**Objective:** Run a real Node.js app as a systemd service and verify crash recovery.

**Steps:**
```bash
mkdir -p ~/labs/node-service && cd ~/labs/node-service
cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  if (req.url === '/crash') {
    process.exit(1);  // simulate a crash
  }
  res.end('OK\n');
}).listen(3000, '0.0.0.0', () => console.log('Listening on :3000'));
EOF

sudo tee /etc/systemd/system/node-demo.service > /dev/null << EOF
[Unit]
Description=Node Demo App
After=network.target

[Service]
Type=simple
User=$(whoami)
WorkingDirectory=$(pwd)
ExecStart=$(which node) server.js
Restart=on-failure
RestartSec=3
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now node-demo
systemctl status node-demo

curl http://localhost:3000
curl http://localhost:3000/crash    # triggers process.exit(1)

sleep 4
systemctl status node-demo          # should show it auto-restarted
journalctl -u node-demo --since "2 minutes ago"
```

**Expected Output:** First `curl` returns "OK". The `/crash` request kills the process; after `RestartSec=3`, `systemctl status` shows the service running again with a new PID. `journalctl` shows both the crash and restart.

**Troubleshooting:** If the service doesn't restart, check `Restart=on-failure` is set and that `process.exit(1)` (non-zero) was actually used — `Restart=on-failure` does NOT trigger on clean `exit(0)`.

---

### Lab 3 (Advanced): Dependency Ordering and Environment Files

**Objective:** Configure a service with dependencies and externalized configuration.

**Steps:**
```bash
# Create a secrets/env file with restricted permissions
sudo mkdir -p /etc/node-demo
sudo tee /etc/node-demo/env > /dev/null << 'EOF'
NODE_ENV=production
PORT=3001
API_SECRET=super-secret-value
EOF
sudo chmod 600 /etc/node-demo/env
sudo chown root:root /etc/node-demo/env

cd ~/labs/node-service
cat > server2.js << 'EOF'
const http = require('http');
const PORT = process.env.PORT || 3000;
http.createServer((req, res) => {
  res.end(`Running on port ${PORT}, secret configured: ${!!process.env.API_SECRET}\n`);
}).listen(PORT, '0.0.0.0', () => console.log(`Listening on :${PORT}`));
EOF

sudo tee /etc/systemd/system/node-demo2.service > /dev/null << EOF
[Unit]
Description=Node Demo App 2
After=network.target node-demo.service
Wants=node-demo.service

[Service]
Type=simple
User=$(whoami)
WorkingDirectory=$(pwd)
EnvironmentFile=/etc/node-demo/env
ExecStart=$(which node) server2.js
Restart=on-failure
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF

sudo systemctl daemon-reload
sudo systemctl enable --now node-demo2
curl http://localhost:3001

# Verify ordering
systemctl list-dependencies node-demo2

# Cleanup both labs
sudo systemctl disable --now node-demo node-demo2 heartbeat
sudo rm /etc/systemd/system/node-demo.service /etc/systemd/system/node-demo2.service /etc/systemd/system/heartbeat.service
sudo systemctl daemon-reload
```

**Expected Output:** `curl` shows "Running on port 3001, secret configured: true" — confirming `EnvironmentFile` loaded correctly. `systemctl list-dependencies` shows `node-demo.service` as a dependency.

**Troubleshooting:** If `EnvironmentFile` values aren't loaded, check the file path is correct and permissions allow systemd (running as root) to read it — but the SERVICE process (running as `User=`) won't be able to read `/etc/node-demo/env` directly if `chmod 600 root:root`; systemd reads it as root and injects the variables into the process environment, which is the secure pattern.

---

## 15. Mini Assignments

1. Write a systemd unit file for a Python script that should restart on failure but NOT on clean exit, with a 10-second restart delay.
2. Explain the difference between `systemctl restart` and `systemctl reload`, and give an example service where `reload` is meaningful.
3. Write the `journalctl` command to show only error-level logs for `myapp.service` from the last hour.
4. Research: what is `systemd-timer` and how would you convert a cron job (`0 2 * * * /opt/backup.sh`) to a systemd timer?

---

## 16. Quiz Questions

1. **What's the difference between `systemctl enable` and `systemctl start`?**
   <details><summary>Answer</summary>`start` runs the service immediately but doesn't affect boot behavior. `enable` creates a symlink so the service starts automatically on future boots, but doesn't start it now. `enable --now` does both.</details>

2. **Why must you run `systemctl daemon-reload` after editing a unit file?**
   <details><summary>Answer</summary>systemd caches unit file definitions in memory. Editing the file on disk doesn't update systemd's in-memory representation — `daemon-reload` tells systemd to re-read all unit files from disk so subsequent `start`/`restart` commands use the updated configuration.</details>

3. **What does `Restart=on-failure` do, and what does it NOT cover?**
   <details><summary>Answer</summary>It automatically restarts the service if the process exits with a non-zero exit code, is killed by certain signals, or times out. It does NOT restart on a clean exit (exit code 0) — for that, you'd need `Restart=always`.</details>

4. **How do you view the last 50 lines of logs for `nginx.service` and follow new logs in real time?**
   <details><summary>Answer</summary>`journalctl -u nginx -n 50 -f`</details>

5. **What's the security benefit of using `EnvironmentFile=` with `chmod 600` instead of inline `Environment=` directives for secrets?**
   <details><summary>Answer</summary>Unit files in `/etc/systemd/system/` are typically world-readable, so secrets in `Environment=` lines would be exposed to any local user. A separate file with `chmod 600` (readable only by root) keeps the secret values out of the world-readable unit file — systemd (running as root) reads the file and injects the variables into the service's environment.</details>

---

## 17. Interview Questions

1. **Q: You deploy a new version of a Node.js app, edit the systemd unit file to change an environment variable, run `systemctl restart myapp`, but the app still shows the OLD environment variable value. What went wrong?**
   **A:** Most likely, `systemctl daemon-reload` wasn't run after editing the unit file. systemd caches unit definitions; without `daemon-reload`, `restart` uses the OLD cached definition (with the old environment variable). The fix: `sudo systemctl daemon-reload && sudo systemctl restart myapp`. This is one of the most common systemd gotchas.

2. **Q: How would you set up a Node.js app to run as a systemd service that starts on boot, restarts on crash but not too aggressively, and logs to the journal?**
   **A:** Create a unit file with `[Service]` section containing: `Type=simple`, `ExecStart=/usr/bin/node server.js`, `WorkingDirectory=` set to the app directory, `User=` a non-root deploy user, `Restart=on-failure` with `RestartSec=5` (avoid hammering immediately), and optionally `StartLimitIntervalSec=60` / `StartLimitBurst=5` (stop trying after 5 failures within 60 seconds, entering "failed" state to avoid infinite restart loops on a fundamentally broken deploy). `StandardOutput=journal`/`StandardError=journal` (default) sends logs to journald. In `[Install]`, set `WantedBy=multi-user.target`. Then `daemon-reload` and `enable --now`.

3. **Q: What's the difference between `systemctl status myapp` showing "active (running)" vs "failed", and how would you investigate a "failed" state?**
   **A:** "active (running)" means the main process started successfully and is currently running. "failed" means either `ExecStart` failed to launch the process at all (e.g., binary not found, permission denied) or the process exited with an error and either `Restart=` isn't configured to retry, or it exceeded `StartLimitBurst` retries. To investigate: `journalctl -u myapp -n 50 --no-pager` shows the actual error output/stack trace from the failed start attempts — this is almost always where the real error message is, since `systemctl status` only shows a summary.

4. **Q: Compare running a Node.js app via `pm2 start server.js` vs a systemd unit file. When would you choose each?**
   **A:** PM2 is a Node.js-specific process manager offering features like cluster mode (multiple instances across CPU cores with built-in load balancing), zero-downtime reloads, and a convenient CLI/dashboard — popular for Node.js-heavy teams and simpler to configure for Node-specific needs. systemd is OS-level, manages ANY type of process uniformly (not just Node.js), integrates with the broader OS (boot ordering, journald logging, resource limits via cgroups, security sandboxing directives), and doesn't require an additional runtime dependency. In practice: systemd is often used to manage PM2 itself (`pm2 startup` generates a systemd unit for the PM2 daemon), combining systemd's boot/restart reliability with PM2's Node.js-specific process management. For simple single-instance apps, a direct systemd unit is often sufficient and one less moving part.

5. **Q: A colleague asks why their service's logs aren't appearing in `/var/log/myapp.log` even though the app uses `console.log`. Where should they look instead, and why?**
   **A:** By default, systemd services have `StandardOutput=journal` and `StandardError=journal`, meaning stdout/stderr (where `console.log`/`console.error` write) are captured by `systemd-journald`, NOT written to a file in `/var/log/`. They should use `journalctl -u myapp` to view these logs. If they specifically need a file (e.g., for a log-shipping agent that tails files), they'd either configure the unit's `StandardOutput=append:/var/log/myapp.log`, or have the application itself write to a log file (and journald would then only capture anything NOT redirected by the app), or use a journald-to-file forwarding configuration.

---

## 18. Advanced Topics

- **systemd timers vs cron**: `.timer` units provide better logging (`journalctl`), can depend on other units, and handle missed runs (`Persistent=true`) — increasingly preferred over crontab for system-level scheduled tasks.
- **Socket activation**: `.socket` units allow systemd to listen on a port and start the service ONLY when a connection arrives — used for on-demand service startup.
- **cgroups integration**: systemd creates a cgroup per service, enabling `CPUQuota=`, `MemoryMax=`, `TasksMax=` resource limits — directly analogous to Docker/Kubernetes resource limits, implemented via the same kernel mechanism (Module 16).
- **`systemd-analyze`**: `systemd-analyze blame` shows which services took longest to start during boot — useful for boot-time optimization.
- **Drop-in overrides**: `systemctl edit myapp` creates an override file without modifying the original unit — useful for environment-specific tweaks without forking the base unit file.

---

## 19. Summary

- systemd (PID 1) manages services via declarative unit files (`.service`), with sections `[Unit]`, `[Service]`, `[Install]`.
- `systemctl start/stop/restart/enable/disable/status` is the core service-management toolkit; ALWAYS `daemon-reload` after editing unit files.
- `journalctl -u <unit> -f` is the primary tool for viewing service logs — replacing scattered log files.
- `Restart=on-failure` + `RestartSec=` gives Node.js apps production-grade crash recovery without extra tooling.
- systemd's cgroup-based resource limiting is conceptually identical to Docker/Kubernetes resource limits — same underlying kernel mechanism.

**Connects To:**
- **Node.js deployment** → Running apps as systemd services vs PM2 (Module 15).
- **Docker** → `docker.service` itself is systemd-managed; cgroups underpin both systemd resource limits and container resource limits (Module 16).
- **Logs/Monitoring** → `journald`/`journalctl` is the foundation for Module 11.
- **Production Ops** → Service reliability, auto-restart, and boot-time startup are core to Module 20.

**Previous module:** [Module 09 — Shell Scripting](../module-09-shell-scripting/README.md) | **Next module:** [Module 11 — Logs and Monitoring](../module-11-logs-and-monitoring/README.md)
