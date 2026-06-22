# Module 20: Production Server Management

> **Module focus:** Bringing everything together — a complete production-readiness checklist, backup strategies, monitoring and alerting, zero-downtime deployments, scaling considerations, and incident response on Linux servers.

---

## 1. Introduction

This final module is a synthesis module: it doesn't introduce many new commands, but instead organizes everything from Modules 01-19 into operational practices for running production Linux servers. By the end, you should be able to take a fresh Ubuntu server and bring it to a "production-ready" state, monitor it, back it up, deploy to it safely, and respond when things go wrong.

---

## 2. Why This Topic Matters

- Individual skills (firewalls, SSH, Docker, monitoring) are necessary but not sufficient — production readiness requires combining them into a coherent, repeatable process.
- Most real-world "DevOps" work is exactly this: keeping existing systems running reliably, not building new infrastructure from scratch.
- Interview questions frequently take the form "you're on call and X happens — what do you do?" — this module builds the mental checklist for those scenarios.
- Backups and incident response are the things teams regret NOT having BEFORE they're needed.

---

## 3. Theory

### 3.1 The Production Readiness Checklist (Visual)

```mermaid
flowchart TD
    A["Fresh Ubuntu Server"] --> B["Security Hardening<br/>(Module 13)"]
    B --> B1["- SSH key-only auth<br/>- ufw firewall<br/>- fail2ban<br/>- automatic updates<br/>- non-root user"]

    A --> C["Application Deployment<br/>(Module 15/16)"]
    C --> C1["- Node.js via PM2 or Docker<br/>- nginx reverse proxy<br/>- environment variables<br/>- SSL/TLS"]

    A --> D["Storage Setup<br/>(Module 14)"]
    D --> D1["- Proper partitioning<br/>- /etc/fstab configured<br/>- monitoring disk usage"]

    A --> E["Monitoring & Logging<br/>(Module 11)"]
    E --> E1["- systemd journal retention<br/>- log rotation<br/>- resource monitoring<br/>- alerting"]

    A --> F["Backup Strategy"]
    F --> F1["- automated database backups<br/>- off-server storage (S3)<br/>- tested restore procedure"]

    A --> G["CI/CD Pipeline<br/>(Module 19)"]
    G --> G1["- automated testing<br/>- automated deployment<br/>- rollback capability"]

    A --> H["Incident Response Plan"]
    H --> H1["- runbooks for common issues<br/>- escalation process<br/>- postmortem culture"]
```

### 3.2 The 3-2-1 Backup Rule

```mermaid
flowchart LR
    A["Production Data<br/>(MongoDB, uploaded files,<br/>configuration)"] --> B["3 copies total"]
    B --> C["2 different storage media<br/>(e.g., local disk + S3)"]
    C --> D["1 copy OFF-SITE<br/>(different region/provider<br/>than production server)"]
```

**Why this matters**: a backup stored on the SAME server as the production data doesn't protect against server loss/disk failure (Module 14) — it only protects against data corruption within the app. An off-site copy protects against the entire server (or AWS region, Module 18) being lost.

### 3.3 Zero-Downtime Deployment Strategies (Comparison)

```mermaid
flowchart TB
    subgraph Rolling["Rolling Update (Module 17 - Kubernetes default)"]
        R1["Pod 1: old"] --> R2["Pod 1: new"]
        R3["Pod 2: old<br/>(still serving traffic)"] --> R4["Pod 2: new"]
        Note1["Gradually replace instances,<br/>never all down at once"]
    end

    subgraph BlueGreen["Blue-Green Deployment"]
        B1["Blue environment<br/>(current production)"]
        B2["Green environment<br/>(new version, fully tested)"]
        B3["Switch load balancer/DNS<br/>from Blue to Green<br/>(instant cutover)"]
        B1 --> B3
        B2 --> B3
        Note2["Old version stays ready<br/>for instant rollback"]
    end

    subgraph PM2Cluster["PM2 Cluster Reload (Module 15)"]
        P1["pm2 reload app"]
        P2["Workers restarted<br/>ONE AT A TIME<br/>(others keep serving)"]
        P1 --> P2
    end
```

---

## 4. Internal Working

### 4.1 Incident Response Decision Flow

```mermaid
flowchart TD
    A["Alert fires:<br/>'API response time > 5s'"] --> B["Acknowledge alert<br/>(stop further pages)"]
    B --> C["Check overall system health:<br/>top, free -h, df -h<br/>(Module 04/11/14)"]
    C --> D{"Resource exhaustion?<br/>(CPU/memory/disk)"}
    D -->|Yes| E["Identify culprit process<br/>(top, ps aux --sort=-%mem)"]
    D -->|No| F["Check application logs:<br/>journalctl -u app, docker logs<br/>(Module 10/16)"]
    E --> G{"Can safely restart<br/>the process?"}
    G -->|Yes| H["pm2 reload / docker restart<br/>(Module 15/16)<br/>- minimal downtime"]
    G -->|No, e.g. DB| I["Investigate before acting -<br/>restarting a database under load<br/>can cause data issues"]
    F --> J{"Error pattern identified?<br/>(e.g., DB connection errors)"}
    J -->|Yes| K["Check dependent service<br/>(database, external API)<br/>(Module 17 connectivity debugging)"]
    J -->|No| L["Check recent deployments -<br/>did this start after a deploy?<br/>(Module 19 - consider rollback)"]
    H --> M["Verify recovery:<br/>health check, monitor metrics"]
    K --> M
    L --> M
    M --> N["Write incident summary /<br/>postmortem (blameless)"]
```

### 4.2 Log Rotation and Retention (extends Module 11)

```mermaid
flowchart LR
    A["Application writes logs<br/>(stdout/stderr -><br/>journald or files)"] --> B["logrotate / journald<br/>retention policy"]
    B --> C{"Log file exceeds<br/>size/age threshold?"}
    C -->|Yes| D["Rotate: rename current log,<br/>compress old logs,<br/>delete logs older than<br/>retention period"]
    C -->|No| E["Continue appending"]
    D --> F["Disk usage stays bounded<br/>(prevents 'disk full' incidents<br/>from Module 14)"]
```

---

## 5. Visual Diagrams

### 5.1 Complete Production Architecture (Synthesis Diagram)

```mermaid
flowchart TB
    Internet["Internet"] -->|HTTPS:443| ALB["AWS Application Load Balancer<br/>or nginx (Module 15)"]
    ALB --> EC2A["EC2 Instance A<br/>(Module 18)"]
    ALB --> EC2B["EC2 Instance B<br/>(Module 18)"]

    subgraph EC2A_inner["EC2 Instance A (Linux)"]
        NginxA["nginx<br/>(SSL termination, Module 15)"]
        AppA["Node.js app<br/>(PM2 cluster or Docker,<br/>Module 15/16)"]
        NginxA --> AppA
    end

    subgraph EC2B_inner["EC2 Instance B (Linux)"]
        NginxB["nginx"]
        AppB["Node.js app"]
        NginxB --> AppB
    end

    EC2A --> EC2A_inner
    EC2B --> EC2B_inner

    AppA --> DB["MongoDB<br/>(separate instance<br/>or managed service)"]
    AppB --> DB

    DB -.->|automated backup| S3["S3 Bucket<br/>(off-site backup,<br/>Module 18)"]

    CloudWatch["CloudWatch / Monitoring<br/>(Module 11 metrics<br/>+ AWS integration)"] -.->|metrics & alerts| EC2A
    CloudWatch -.-> EC2B
    CloudWatch -.-> DB

    CICD["CI/CD Pipeline<br/>(Module 19)"] -->|deploy| EC2A
    CICD -->|deploy| EC2B
```

### 5.2 Scaling Decision Tree

```mermaid
flowchart TD
    A["Application under increased load"] --> B{"What's the bottleneck?<br/>(check top, df, network)"}
    B -->|CPU-bound, app logic| C{"Stateless app?"}
    C -->|Yes| D["Horizontal scaling:<br/>add more instances/pods<br/>(Module 17 replicas)"]
    C -->|No - in-memory state| E["Refactor to externalize state<br/>(Redis, database) first,<br/>THEN scale horizontally"]
    B -->|Memory-bound| F["Vertical scaling:<br/>larger instance type,<br/>OR fix memory leak<br/>(Module 11)"]
    B -->|Database-bound| G["Database scaling:<br/>read replicas, indexing,<br/>connection pooling,<br/>or managed DB service"]
    B -->|Disk I/O-bound| H["Faster storage (Module 14):<br/>EBS gp3/io2,<br/>or move to managed storage"]
```

---

## 6. Detailed Explanations

### 6.1 Production Readiness Checklist (Detailed)

```bash
# === SECURITY (Module 13) ===
# [ ] Non-root user with sudo created
# [ ] SSH key-based auth only, password auth disabled
sudo grep -E "PasswordAuthentication|PermitRootLogin" /etc/ssh/sshd_config

# [ ] Firewall configured (only necessary ports open)
sudo ufw status verbose

# [ ] fail2ban running
sudo fail2ban-client status sshd

# [ ] Automatic security updates enabled
cat /etc/apt/apt.conf.d/20auto-upgrades

# === APPLICATION (Module 15/16) ===
# [ ] App runs as non-root user
ps aux | grep node

# [ ] App auto-restarts on crash AND on reboot
pm2 list
systemctl is-enabled docker

# [ ] Environment variables set securely (not in git)
ls -la /opt/app/.env  # should NOT be in git repo

# [ ] nginx configured with SSL (Module 15)
sudo nginx -t
curl -I https://yourdomain.com

# === STORAGE (Module 14) ===
# [ ] Disk usage monitored, alerts configured
df -h

# [ ] /etc/fstab correct, no manual unlisted mounts
cat /etc/fstab

# === MONITORING (Module 11) ===
# [ ] Log rotation configured
cat /etc/logrotate.d/* | grep -A5 "your-app"

# [ ] journald retention bounded
journalctl --disk-usage

# [ ] Resource monitoring in place (CloudWatch, Prometheus, etc.)

# === BACKUPS ===
# [ ] Database backup script scheduled (cron)
crontab -l

# [ ] Backups stored off-server (S3)
aws s3 ls s3://my-app-backups/

# [ ] Restore procedure TESTED (not just backup creation)

# === CI/CD (Module 19) ===
# [ ] Tests run automatically on push
# [ ] Deployment is automated and repeatable
# [ ] Rollback procedure exists and is documented
```

### 6.2 Database Backup Script (MongoDB example)

```bash
#!/bin/bash
# /opt/scripts/backup-mongo.sh
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_DIR="/tmp/mongo-backup-$TIMESTAMP"
S3_BUCKET="s3://my-app-backups/mongo"
RETENTION_DAYS=30

echo "Starting MongoDB backup: $TIMESTAMP"

# Dump database (Module 09 - structured script)
mongodump --uri="mongodb://localhost:27017/myapp" --out="$BACKUP_DIR"

# Compress
tar -czf "${BACKUP_DIR}.tar.gz" -C "$(dirname $BACKUP_DIR)" "$(basename $BACKUP_DIR)"

# Upload to S3 (Module 18)
aws s3 cp "${BACKUP_DIR}.tar.gz" "$S3_BUCKET/mongo-backup-$TIMESTAMP.tar.gz"

# Cleanup local files
rm -rf "$BACKUP_DIR" "${BACKUP_DIR}.tar.gz"

# Remove old backups from S3 (older than retention period)
CUTOFF_DATE=$(date -d "-$RETENTION_DAYS days" +%Y%m%d)
aws s3 ls "$S3_BUCKET/" | while read -r line; do
  FILE_DATE=$(echo "$line" | grep -oP 'mongo-backup-\K[0-9]{8}' || true)
  if [[ -n "$FILE_DATE" && "$FILE_DATE" < "$CUTOFF_DATE" ]]; then
    FILE_NAME=$(echo "$line" | awk '{print $4}')
    echo "Deleting old backup: $FILE_NAME"
    aws s3 rm "$S3_BUCKET/$FILE_NAME"
  fi
done

echo "Backup completed: mongo-backup-$TIMESTAMP.tar.gz"
```

```bash
# Schedule via cron (Module 09/10) - daily at 2 AM
# crontab -e
0 2 * * * /opt/scripts/backup-mongo.sh >> /var/log/mongo-backup.log 2>&1
```

### 6.3 Restore Procedure (MUST be tested regularly)

```bash
# Download backup from S3
aws s3 cp s3://my-app-backups/mongo/mongo-backup-20260610-020000.tar.gz /tmp/

# Extract
cd /tmp && tar -xzf mongo-backup-20260610-020000.tar.gz

# Restore to a TEST database first (never restore directly to production
# without verifying the backup is valid!)
mongorestore --uri="mongodb://localhost:27017/myapp_restore_test" /tmp/mongo-backup-20260610-020000/myapp

# Verify data looks correct
mongosh myapp_restore_test --eval "db.users.countDocuments()"

# Only after verification, restore to production (during a maintenance window)
# mongorestore --uri="mongodb://localhost:27017/myapp" --drop /tmp/mongo-backup-20260610-020000/myapp
```

---

## 7. Command Syntax

```bash
mongodump --uri="..." --out=DIR
mongorestore --uri="..." [--drop] DIR
aws s3 cp/sync/ls/rm
crontab -e / crontab -l
journalctl --disk-usage
logrotate -d /etc/logrotate.conf   # dry run
```

---

## 8. Command Breakdown

### `crontab -e` (Scheduled Tasks)

| What it does | Edits the current user's cron table — schedules commands to run automatically at specified times |
|---|---|
| **Syntax** | `crontab -e` (edit), `crontab -l` (list), `crontab -r` (remove all) |
| **Cron format** | `MIN HOUR DAY MONTH WEEKDAY COMMAND` — e.g., `0 2 * * *` = every day at 2:00 AM |
| **Production use case** | Scheduling backup scripts, log cleanup, certificate renewal checks (Module 13's Let's Encrypt renewal), health check scripts |
| **Troubleshooting** | Cron jobs run in a MINIMAL environment (no `.bashrc`, limited `PATH`) — scripts that work when run manually may fail under cron due to missing environment variables; always use absolute paths and explicitly source needed environment in the script, and redirect output to a log file (`>> /var/log/job.log 2>&1`) for debugging |

### `journalctl --disk-usage` and Retention

| What it does | Shows how much disk space the systemd journal (Module 10/11) is using, and configures retention limits |
|---|---|
| **Syntax** | `journalctl --disk-usage`; configure limits in `/etc/systemd/journald.conf` (`SystemMaxUse=500M`) |
| **Production use case** | Unbounded journal growth can fill `/var/log` (Module 14), causing a "disk full" incident — setting `SystemMaxUse` prevents this |
| **Troubleshooting** | If `/var` fills up unexpectedly, `journalctl --disk-usage` and `du -sh /var/log/journal/*` (Module 04) are often the first places to check |

### `logrotate`

| What it does | Rotates, compresses, and removes old log files based on configured policies |
|---|---|
| **Syntax** | Configuration files in `/etc/logrotate.d/`; test with `logrotate -d /etc/logrotate.conf` (dry run, `-d` = debug, doesn't actually rotate) |
| **Example config** | ```/var/log/myapp/*.log {\n  daily\n  rotate 14\n  compress\n  missingok\n  notifempty\n}``` — keeps 14 days of compressed daily logs |
| **Production use case** | Applications that write to log FILES (rather than stdout/journald) need logrotate to prevent unbounded disk growth |

---

## 9. Real-World Examples

```bash
# Pre-deployment checklist script - run before any production deploy
#!/bin/bash
set -euo pipefail

echo "=== Pre-Deployment Checks ==="

echo "1. Disk space:"
df -h / | tail -1

echo "2. Current app status:"
pm2 list || docker ps

echo "3. Recent error count in logs:"
journalctl -u myapp --since "1 hour ago" -p err --no-pager | wc -l

echo "4. Database connectivity:"
mongosh --eval "db.adminCommand('ping')" --quiet

echo "5. Current git commit deployed:"
cd /opt/app && git rev-parse HEAD

echo "=== Checks complete - safe to proceed with deployment ==="
```

```bash
# Post-incident: gathering data for a postmortem
mkdir -p /tmp/incident-$(date +%Y%m%d)
cd /tmp/incident-$(date +%Y%m%d)

# System state at time of incident
journalctl --since "1 hour ago" > journal.log
docker ps -a > docker-ps.log
docker stats --no-stream > docker-stats.log
top -bn1 > top.log
df -h > disk.log
free -h > memory.log

# Application logs
docker logs myapp --since 1h > app.log 2>&1

# Compress for sharing with team
tar -czf incident-data.tar.gz *.log
```

---

## 10. Production Use Cases

1. **Automated nightly backups** with off-site storage and periodic restore testing — prevents data loss disasters.
2. **Pre-deployment health checks** integrated into CI/CD (Module 19) — catch problems before they reach users.
3. **Log rotation policies** preventing disk-full incidents (Module 14) from unbounded application logs.
4. **Blameless postmortems** after incidents — focus on system/process improvements, not individual blame, to build a culture of learning.
5. **Capacity planning**: monitoring trends (Module 11) over weeks/months to anticipate when scaling will be needed BEFORE it becomes an emergency.
6. **Runbooks**: documented step-by-step procedures for common incidents (e.g., "database connection pool exhausted") so any team member can respond, not just the original author.

---

## 11. Common Mistakes

1. **Backups that have never been restored** — a backup you haven't tested restoring is not a verified backup.
2. **Backups stored on the same server/disk as production data** — doesn't protect against server/disk failure (Module 14).
3. **No log rotation** — logs silently fill the disk over months until a "disk full" incident (Module 14) takes down the application.
4. **Cron jobs that fail silently** — without output redirection and monitoring, a broken backup script can fail for weeks unnoticed.
5. **No staging environment** — testing changes directly in production.
6. **Manual, undocumented deployment processes** — when the one person who knows the process is unavailable during an incident.
7. **Treating monitoring alerts as noise** — alert fatigue from poorly-tuned thresholds leads to real issues being missed.
8. **No incident response plan** — scrambling to figure out WHO does WHAT during an actual outage wastes critical time.

---

## 12. Best Practices

- Follow the 3-2-1 backup rule; TEST restores quarterly (at minimum).
- Automate everything that's done more than twice (deployments, backups, certificate renewals).
- Use Infrastructure as Code (Terraform, mentioned as advanced topic in Module 18) so server configuration is reproducible.
- Maintain runbooks for common incident types, written in advance, kept up to date.
- Conduct blameless postmortems after every significant incident — document timeline, root cause, and action items.
- Set up monitoring BEFORE you need it — by the time performance degrades, you want historical data to compare against.
- Practice "game days" — deliberately simulate failures (kill a process, fill a disk in staging) to validate monitoring and response procedures.
- Keep a "break glass" emergency access procedure documented (e.g., how to access a server if the normal CI/CD deploy user's key is compromised).

---

## 13. Security Considerations

- Backup files often contain SENSITIVE DATA (user data, credentials) — encrypt backups at rest (S3 server-side encryption, Module 18) and restrict access via IAM policies.
- Incident response may require TEMPORARY elevated access — use time-bound IAM roles or `sudo` with logging (Module 13's auditd) rather than permanent credential sharing.
- Postmortem documents may contain sensitive details about vulnerabilities — control access appropriately while still sharing learnings broadly within the organization.
- Regularly review and rotate all credentials used in backup scripts, CI/CD pipelines (Module 19), and monitoring integrations.

---

## 14. Hands-on Labs

### Lab 1 (Beginner): Set Up Automated Backups with Rotation

**Objective:** Create an automated backup script with retention policy, scheduled via cron.

**Steps:**
```bash
# Set up a simple "database" to back up (using a directory of files for simplicity)
mkdir -p ~/prod-data
echo '{"users": 100, "timestamp": "'$(date)'"}'> ~/prod-data/data.json

mkdir -p ~/backups ~/scripts

cat > ~/scripts/backup.sh << 'EOF'
#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
SOURCE_DIR="$HOME/prod-data"
BACKUP_DIR="$HOME/backups"
RETENTION_DAYS=7

# Create backup
tar -czf "$BACKUP_DIR/backup-$TIMESTAMP.tar.gz" -C "$SOURCE_DIR" .
echo "Created backup-$TIMESTAMP.tar.gz"

# Remove backups older than retention period
find "$BACKUP_DIR" -name "backup-*.tar.gz" -mtime +$RETENTION_DAYS -delete
echo "Cleaned up old backups"

# List current backups
ls -lh "$BACKUP_DIR"
EOF

chmod +x ~/scripts/backup.sh

# Run manually to test
~/scripts/backup.sh

# Schedule via cron - every minute for testing (in production, use "0 2 * * *")
(crontab -l 2>/dev/null; echo "* * * * * $HOME/scripts/backup.sh >> $HOME/backup.log 2>&1") | crontab -

# Wait a couple minutes, then check
sleep 130
cat ~/backup.log
ls -lh ~/backups
```

**Expected Output:** A new backup file is created each minute (for testing); `backup.log` shows the output. Verify by checking `crontab -l`.

**Troubleshooting:** If the cron job doesn't run, check `grep CRON /var/log/syslog` (Module 11) for errors. Remember cron runs with a minimal environment — always use absolute paths in cron scripts.

**Cleanup:**
```bash
crontab -r   # removes all cron jobs for this user - use carefully!
```

---

### Lab 2 (Intermediate): Test a Restore Procedure

**Objective:** Practice the full backup-and-restore cycle, including verification — the step most teams skip.

**Steps:**
```bash
# Using the backups from Lab 1
cd ~/backups
LATEST_BACKUP=$(ls -t backup-*.tar.gz | head -1)
echo "Restoring from: $LATEST_BACKUP"

# Simulate data loss
rm -rf ~/prod-data
echo "Production data 'lost'"
ls ~/prod-data 2>&1 || echo "Confirmed: prod-data directory is gone"

# Restore to a TEST location first (best practice - verify before overwriting)
mkdir -p ~/restore-test
tar -xzf "$LATEST_BACKUP" -C ~/restore-test

# Verify restored data
echo "Restored data contents:"
cat ~/restore-test/data.json

# Only after verification, restore to production location
mkdir -p ~/prod-data
cp -r ~/restore-test/* ~/prod-data/
echo "Production data restored:"
cat ~/prod-data/data.json
```

**Expected Output:** Data is successfully recovered, with verification happening BEFORE overwriting the "production" location — this is the critical habit that prevents restoring a corrupted/wrong backup directly over good data.

---

### Lab 3 (Advanced): Simulate an Incident and Practice the Response Workflow

**Objective:** Use the incident response decision flow (section 4.1) on a simulated problem, gathering diagnostic data as you would for a real postmortem.

**Steps:**
```bash
# Set up a small Node.js app with a deliberate memory leak (Module 11 callback)
mkdir -p ~/incident-lab && cd ~/incident-lab
cat > app.js << 'EOF'
const http = require('http');
let leak = [];

const server = http.createServer((req, res) => {
  if (req.url === '/leak') {
    // Simulate a memory leak
    leak.push(new Array(1000000).fill('x'));
    res.end(`Leak size: ${leak.length}\n`);
  } else if (req.url === '/health') {
    res.end('OK\n');
  } else {
    res.end('Hello\n');
  }
});

server.listen(3000, () => console.log('Server running on :3000'));

process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => process.exit(0));
});
EOF

# Run with PM2 (Module 15)
npm install -g pm2 2>/dev/null || true
pm2 start app.js --name incident-app --max-memory-restart 100M

# === SIMULATE THE INCIDENT ===
# Trigger the memory leak repeatedly
for i in {1..50}; do curl -s http://localhost:3000/leak > /dev/null; done

# === RESPONSE WORKFLOW (following section 4.1) ===

echo "Step 1: Check overall health"
pm2 list

echo "Step 2: Check memory usage of the process"
pm2 describe incident-app | grep -i memory

echo "Step 3: Gather diagnostic data BEFORE remediation"
mkdir -p ~/incident-data
pm2 logs incident-app --lines 50 --nostream > ~/incident-data/app.log
pm2 describe incident-app > ~/incident-data/process-info.log
free -h > ~/incident-data/memory.log

echo "Step 4: PM2's --max-memory-restart should auto-restart the process"
sleep 5
pm2 list   # check restart count increased

echo "Step 5: Verify recovery"
curl -s http://localhost:3000/health

echo "Step 6: Write incident summary"
cat > ~/incident-data/postmortem.md << 'EOF'
# Incident Postmortem: Memory Leak in incident-app

## Summary
The /leak endpoint caused unbounded memory growth, triggering PM2's
--max-memory-restart threshold (100MB).

## Timeline
- Repeated requests to /leak caused process memory to grow
- PM2 detected memory exceeded 100MB and restarted the process automatically
- Service recovered automatically; brief interruption during restart

## Root Cause
Application code appends to a global array without bounds, with no
cleanup mechanism (classic memory leak, Module 11).

## Action Items
- [ ] Fix the /leak endpoint to not retain references indefinitely
- [ ] Add memory usage monitoring/alerting BEFORE PM2's hard restart threshold
- [ ] Add a load test to CI (Module 19) that would catch this pattern
EOF
cat ~/incident-data/postmortem.md
```

**Expected Output:** PM2 automatically restarts the process when it exceeds 100MB memory (visible in `pm2 list`'s restart count), the `/health` endpoint recovers, and you've produced a structured postmortem document — exactly the artifact a real incident would require.

**Cleanup:**
```bash
pm2 delete incident-app
```

---

## 15. Mini Assignments

1. Write a checklist (in your own words, based on section 6.1) of the top 10 things you'd verify before declaring a new server "production ready."
2. Design (in writing, no need to implement) a backup strategy for an application using PostgreSQL + user-uploaded files stored on local disk. Address: what gets backed up, how often, where it's stored, and how you'd test restores.
3. Write a runbook for the scenario: "PM2 shows an app with 500+ restarts in the last hour." What would you check, in what order?
4. Research: what is "alert fatigue" and what techniques do production teams use to reduce it while still catching real issues?

---

## 16. Quiz Questions

1. **What is the 3-2-1 backup rule, and why does it specifically require an OFF-SITE copy?**
   <details><summary>Answer</summary>The 3-2-1 rule states: keep 3 total copies of data, on 2 different types of storage media, with 1 copy stored off-site. The off-site requirement specifically protects against scenarios where the ENTIRE primary location is lost or compromised — e.g., the production server's disk fails (Module 14), the entire AWS region has an outage (Module 18), or the server is compromised by an attacker who could also delete locally-accessible backups. A backup on the same server or same physical location as production doesn't protect against these "whole-location" failure scenarios.</details>

2. **Why is "testing the restore procedure" considered as important as (or more important than) creating the backup itself?**
   <details><summary>Answer</summary>A backup that has never been restored is unverified — it could be corrupted, incomplete (missing some data due to a script bug), in an incompatible format due to a version mismatch, or the restore procedure itself might be undocumented/broken (e.g., missing credentials, wrong connection strings). Many organizations have discovered, only during an actual disaster, that their months/years of "backups" were unusable. Regularly testing restores (ideally automated, into a separate test environment) verifies the ENTIRE backup pipeline works, not just the backup-creation half.</details>

3. **In the incident response decision flow, why does the flowchart treat "restarting a database under load" differently from "restarting a stateless application process"?**
   <details><summary>Answer</summary>A stateless application process (Module 15's PM2/Module 16's Docker container) holds no critical in-memory state that would be lost on restart — clients reconnect and the process resumes normal operation, often with brief/no downtime (PM2 cluster mode, Module 15). A DATABASE, however, may have in-flight transactions, write-ahead logs being flushed, replication state, or connections from MULTIPLE dependent services — an abrupt restart could cause data loss, corruption, or cascading failures in dependent services that aren't expecting the database to disappear. Database issues require more careful investigation (checking what's actually wrong, whether a restart is even the right fix) before acting, whereas a crashed/leaking application process is often safe to restart immediately as a mitigation while the root cause is investigated separately.</details>

4. **Explain why cron jobs commonly fail in ways that don't happen when running the same script manually, and how to mitigate this.**
   <details><summary>Answer</summary>Cron executes jobs with a MINIMAL environment — it doesn't load `.bashrc`/`.bash_profile`, has a much more limited `PATH` (often just `/usr/bin:/bin`), and has no interactive shell context. A script that works when run manually (where your full shell environment with custom `PATH` entries, aliases, and environment variables like `AWS_PROFILE` is loaded) may fail under cron because a command isn't found, an environment variable is unset, or a relative path doesn't resolve as expected (cron's working directory is typically the user's home directory, not wherever you'd normally run the script from). Mitigations: use ABSOLUTE paths for all commands and files in cron scripts, explicitly set/export any required environment variables AT THE TOP of the script, and always redirect output (`>> logfile 2>&1`) so failures are visible rather than silent.</details>

5. **What is a "blameless postmortem" and why do production teams value this practice?**
   <details><summary>Answer</summary>A blameless postmortem is a structured review after an incident that focuses on understanding WHAT happened, WHY the systems/processes allowed it to happen, and WHAT CAN BE IMPROVED — explicitly avoiding blaming individuals for mistakes. The reasoning: almost all incidents result from a combination of systemic factors (inadequate monitoring, missing safeguards, unclear documentation, time pressure) rather than purely individual error — and even when a specific action triggered the incident, anyone in that situation with that information at that time could plausibly have made the same choice. Blame-focused postmortems make people afraid to be transparent about mistakes (leading to hidden problems and slower incident response in the future), while blameless postmortems encourage honest disclosure of what actually happened, leading to better systemic fixes (improved monitoring, better documentation, additional safeguards) that prevent RECURRENCE — which is the actual goal.</details>

---

## 17. Interview Questions

1. **Q: You're handed a production Ubuntu server that's been running for 2 years with no documentation. How would you assess its current state and bring it up to "production ready" standards, without causing downtime?**
   **A:** I'd start with READ-ONLY investigation before changing anything: check `uptime`, `uname -a`, and `lsb_release -a` (Module 02) for OS/kernel version and how long it's been running; `systemctl list-units --type=service --state=running` (Module 10) to see what's actually running; `ss -tlnp` (Module 12) for listening ports/services; `ufw status` and `iptables -L` (Module 13) for firewall state; `df -h` and `cat /etc/fstab` (Module 14) for storage; `crontab -l` (and `/etc/cron.d/`) for scheduled jobs; check for existing monitoring agents (`ps aux | grep -i -E "datadog|newrelic|cloudwatch"`); check `/var/log/auth.log` for who has SSH access. I'd document everything found BEFORE changing anything — this becomes the missing documentation. Then prioritize fixes by RISK vs DISRUPTION: things like enabling automatic security updates (Module 13) or setting up backups are LOW-risk, can be done immediately without downtime. Things like SSH hardening (Module 13) need care — I'd ensure key-based auth works for ALL current users BEFORE disabling password auth, to avoid locking anyone out. Firewall changes (Module 13) need to be done carefully, ideally with a console/out-of-band access method available in case a rule breaks SSH access. I'd avoid touching anything that's "working" without understanding WHY it's configured that way first — there may be undocumented reasons.

2. **Q: Your team's database backup script has been running successfully (exit code 0, files created in S3) for 6 months. During an actual incident, you discover the backups are unusable. What could have gone wrong, and how would you prevent this in the future?**
   **A:** Several possibilities: (1) The backup script might be backing up the WRONG database/connection string (e.g., pointing to a staging database after a configuration change) — `mongodump` would succeed and produce a valid file, just of the wrong (possibly empty or stale) data. (2) The backup format might be INCOMPATIBLE with the restore tool's version if `mongodump`/`mongorestore` versions diverged over 6 months. (3) The backup might be missing some collections/tables due to permissions issues that don't cause a hard failure (e.g., the backup user lacks read access to a newly-added collection — `mongodump` might complete "successfully" while silently skipping it). (4) The S3 upload might be succeeding but to a bucket/path that's also being modified/deleted by a lifecycle policy, leaving only very recent (possibly mid-corruption) backups. Prevention: the core fix is AUTOMATED RESTORE TESTING — a scheduled job (separate from the backup job) that downloads the LATEST backup, restores it to an isolated test database, and runs VERIFICATION QUERIES (e.g., "does the users collection have a count within expected range, does a known test record exist") — alerting if restore fails OR if data looks wrong. "The backup script exited 0" should never be the only signal of backup health.

3. **Q: How would you design a zero-downtime deployment process for a Node.js application running on two EC2 instances behind a load balancer?**
   **A:** Use a ROLLING deployment approach: (1) Remove instance A from the load balancer's healthy targets (or rely on the LB's health check failing once the app is mid-restart) — AWS ALB target groups support deregistration with a "connection draining" period that lets in-flight requests complete (Module 18). (2) On instance A, deploy the new version: pull new Docker image or update code (Module 19's CI/CD pipeline), and either `pm2 reload` (Module 15, zero-downtime within PM2's cluster mode) or restart the Docker container. (3) Run a health check against instance A directly (bypassing the LB) to confirm the new version is healthy. (4) Re-register instance A with the load balancer. (5) Repeat steps 1-4 for instance B. (6) Throughout, instance B (then A) continues serving traffic, so users experience NO downtime — at most, briefly reduced capacity (1 of 2 instances) during each instance's update window. This is essentially a manual/scripted version of what Kubernetes rolling updates (Module 17) do automatically with `maxUnavailable`/`maxSurge` settings, and CI/CD (Module 19) would orchestrate this sequence automatically, including the health checks and the ability to HALT/ROLLBACK if instance A's health check fails after deployment (before touching instance B).

4. **Q: Your monitoring shows disk usage on a production server steadily climbing 1% per day with no corresponding increase in traffic. Walk through how you'd investigate and what long-term fixes you might implement.**
   **A:** Investigation (Module 14's disk investigation flowchart): `df -h` confirms which filesystem is filling; `du -sh /var/* /opt/* /home/* 2>/dev/null | sort -rh | head -10` (Module 04) identifies which top-level directory is growing — common culprits are `/var/log` (application or system logs without rotation, Module 11), `/var/lib/docker` (unused images/containers/volumes accumulating, Module 16's `docker system df`), or an application's upload/cache directory growing unbounded. Once the directory is identified, narrow further: for logs, check `ls -lht /var/log/myapp/ | head` for file sizes and check if `logrotate` (section 8) is configured for that path. For Docker, `docker system df` shows reclaimable space from old images/build cache. Long-term fixes: configure `logrotate` for any log files not already covered, set up `docker system prune` on a schedule (with care not to remove things still in use) or configure Docker's built-in log rotation (`--log-opt max-size`), and most importantly — set up disk usage ALERTING at e.g. 70%/85%/95% thresholds (Module 11) so this is caught proactively rather than via "steadily climbing" trend analysis after the fact. If the growth is from legitimate data (e.g., user uploads), this is actually a CAPACITY PLANNING signal — calculate the growth rate and plan a storage expansion (Module 14's EBS resize, Module 18) or migration to object storage (S3) BEFORE the disk fills.

5. **Q: How does everything covered in this course — from basic commands to Kubernetes and AWS — fit together in a typical "day in the life" of someone managing production Linux infrastructure for a Node.js/MongoDB application?**
   **A:** A realistic day might involve: checking overnight monitoring alerts/dashboards (Module 11) for anomalies — maybe a memory usage graph trending up, prompting investigation with `top`/`ps` (Module 04) and potentially identifying a memory leak pattern (Module 11). Reviewing a CI/CD pipeline (Module 19) that ran overnight, checking why a test failed — reproducing it locally with Docker (Module 16) to debug a "works on my machine" issue. Responding to a Slack message about a slow API endpoint — SSHing into a server (Module 12), checking `docker logs` (Module 16) or `kubectl logs` (Module 17) for errors, finding a database connection pool exhaustion issue, and checking MongoDB connection counts. Reviewing a pull request that adds a new environment variable — ensuring it's documented and will be properly set in the CI/CD secrets (Module 19) and Kubernetes ConfigMaps/Secrets (Module 17) for all environments. Running a planned EBS volume resize (Module 14/18) on a database server that's approaching capacity, following the live-resize procedure with zero downtime. Updating a security group rule (Module 13/18) to allow a new internal service to connect to the database, then verifying with `nc`/`telnet` connectivity tests. At the end of the day, reviewing the automated backup logs (this module) to confirm last night's backup succeeded, and perhaps updating a runbook based on something learned during the day's troubleshooting. Throughout all of this, the underlying Linux concepts — processes, file permissions, networking, systemd, namespaces/cgroups — are the common thread that makes Docker, Kubernetes, and AWS comprehensible rather than "magic," which is exactly the perspective this course aimed to build.</details>

---

## 18. Advanced Topics

- **Chaos engineering**: deliberately injecting failures (killing pods, adding network latency) in production (carefully, with safeguards) to validate resilience — tools like Chaos Mesh, Gremlin.
- **SLOs/SLIs/Error budgets**: formal frameworks (from Google's SRE practices) for defining and measuring reliability targets.
- **Multi-region architectures**: active-active or active-passive setups across AWS regions for disaster recovery.
- **Configuration management at scale**: Ansible, Chef, Puppet for managing configuration across many servers (vs. manual SSH-based changes).
- **Observability vs monitoring**: distributed tracing (Jaeger, OpenTelemetry) for understanding request flows across microservices.
- **On-call practices**: rotation design, escalation policies, reducing alert fatigue, and sustainable on-call culture.

---

## 19. Summary

This module — and this course — comes full circle: the `df -h`, `ps aux`, `systemctl`, `ufw`, and `journalctl` commands from Module 01-04 are the SAME commands you reach for during a production incident in Module 20, whether the workload is a bare Node.js process, a Docker container, or a Kubernetes pod on AWS. Production server management is fundamentally about:

- Knowing your system well enough to recognize what's NORMAL, so you can spot what's NOT.
- Having automated, tested processes for the routine (backups, deployments) so they're reliable under pressure.
- Having a calm, structured approach for the exceptional (incidents) so response is effective rather than panicked.
- Continuously feeding lessons learned (postmortems) back into improving the system.

**Connects To:**
- Every module in this course — production management is the synthesis of Linux fundamentals (Modules 01-12), security (Module 13), storage (Module 14), and the Docker/Kubernetes/AWS/CI-CD ecosystem (Modules 15-19).

**Previous module:** [Module 19 — Linux for CI/CD](../module-19-linux-for-cicd/README.md) | **Next:** [Hands-on Projects](../projects/README.md)

---

*This completes the 20-module Linux course. Next: the [Hands-on Projects](../projects/README.md) section provides 10 end-to-end projects applying these concepts, followed by [Interview Preparation](../interview-preparation/README.md) and [Cheatsheets](../cheatsheets/README.md).*
