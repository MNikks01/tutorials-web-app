# Project 10: Build a Production-Ready Linux Server

## Objective

Capstone project: take everything from Projects 1-9 and apply the full Module 20 production readiness checklist — security hardening, automated backups, zero-downtime deploys, and an incident response runbook — producing a server you'd be comfortable handing to a team.

## Prerequisites

- Completed Projects 1-9.
- Module 13 (Security), Module 20 (Production Server Management).

## Step-by-Step Instructions

### 1. Run through the security hardening checklist (Module 13/20)

```bash
# SSH hardening
sudo nano /etc/ssh/sshd_config
```

```
PermitRootLogin no
PasswordAuthentication no
```

```bash
sudo systemctl restart sshd

# Verify (from a NEW terminal, keeping your current session open as a fallback)
ssh -i ~/.ssh/mern-deploy-key ubuntu@<EC2_PUBLIC_IP> "echo still works"
```

```bash
# Install and configure fail2ban
sudo apt install -y fail2ban
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd

# Enable automatic security updates
sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

### 2. Verify defense-in-depth firewall layers

```bash
sudo ufw status verbose
# Should show: OpenSSH (22), Nginx Full (80,443) - nothing else

# Confirm in AWS Console: Security Group matches (only 22, 80, 443)
aws ec2 describe-security-groups --group-ids <sg-id> --query 'SecurityGroups[0].IpPermissions'
```

### 3. Set up automated, off-site database backups (Module 20)

```bash
mkdir -p ~/scripts
nano ~/scripts/backup-mongo.sh
```

```bash
#!/bin/bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d-%H%M%S)
BACKUP_DIR="/tmp/mongo-backup-$TIMESTAMP"
S3_BUCKET="s3://your-mern-app-backups/mongo"

cd ~/apps/mern-app
docker compose exec -T mongo mongodump \
  --username admin --password "$MONGO_PASSWORD" \
  --authenticationDatabase admin \
  --archive > "/tmp/mongo-backup-$TIMESTAMP.archive"

aws s3 cp "/tmp/mongo-backup-$TIMESTAMP.archive" "$S3_BUCKET/mongo-backup-$TIMESTAMP.archive"
rm "/tmp/mongo-backup-$TIMESTAMP.archive"

# Retain last 30 days
CUTOFF=$(date -d "-30 days" +%Y%m%d)
aws s3 ls "$S3_BUCKET/" | while read -r line; do
  FILE_DATE=$(echo "$line" | grep -oP 'mongo-backup-\K[0-9]{8}' || true)
  if [[ -n "$FILE_DATE" && "$FILE_DATE" < "$CUTOFF" ]]; then
    aws s3 rm "$S3_BUCKET/$(echo "$line" | awk '{print $4}')"
  fi
done

echo "Backup complete: mongo-backup-$TIMESTAMP.archive"
```

```bash
chmod +x ~/scripts/backup-mongo.sh

# Create the S3 bucket
aws s3 mb s3://your-mern-app-backups

# Source MONGO_PASSWORD and schedule daily at 2am
echo 'source ~/apps/mern-app/.env' >> ~/.bashrc
(crontab -l 2>/dev/null; echo "0 2 * * * source ~/apps/mern-app/.env && /home/ubuntu/scripts/backup-mongo.sh >> /home/ubuntu/backup.log 2>&1") | crontab -

# Test it now
~/scripts/backup-mongo.sh
aws s3 ls s3://your-mern-app-backups/mongo/
```

### 4. Test the restore procedure

```bash
# Download a backup and restore to a TEST database
aws s3 cp s3://your-mern-app-backups/mongo/mongo-backup-XXXXXXXX.archive /tmp/

docker compose exec -T mongo mongorestore \
  --username admin --password "$MONGO_PASSWORD" \
  --authenticationDatabase admin \
  --nsFrom 'mernapp.*' --nsTo 'mernapp_restore_test.*' \
  --archive < /tmp/mongo-backup-XXXXXXXX.archive

docker compose exec mongo mongosh -u admin -p "$MONGO_PASSWORD" --authenticationDatabase admin \
  --eval "db.getSiblingDB('mernapp_restore_test').items.countDocuments()"
```

### 5. Document a runbook for common incidents

```bash
mkdir -p ~/runbooks
nano ~/runbooks/app-down.md
```

```markdown
# Runbook: Application Not Responding

## Symptoms
- Health check alerts firing
- curl http://yourdomain.com returns error/timeout

## Investigation Steps
1. SSH to the server: `ssh -i ~/.ssh/mern-deploy-key ubuntu@<IP>`
2. Check container status: `cd ~/apps/mern-app && docker compose ps`
3. Check logs: `docker compose logs --tail=100 backend`
4. Check resource usage: `docker stats --no-stream`, `df -h`, `free -h`
5. Check nginx/frontend container: `docker compose logs frontend`

## Common Fixes
- Container crashed (exit code != 0): `docker compose up -d` (restarts crashed containers)
- OOM killed (exit code 137): check `docker stats`, consider increasing memory limit in docker-compose.yml
- Disk full: `df -h`, clean up with `docker system prune` (CAUTION: review what will be removed first)
- MongoDB connection errors: `docker compose logs mongo`, verify MONGO_PASSWORD in .env matches

## Escalation
If unresolved in 30 minutes, escalate to [team lead] with:
- Output of steps 2-5 above
- Recent deploy.log entries
- Recent CloudWatch alarm history
```

### 6. Final production readiness audit script

```bash
nano ~/scripts/readiness-check.sh
```

```bash
#!/bin/bash
echo "=== Production Readiness Audit ==="

echo -n "1. SSH password auth disabled: "
grep -q "^PasswordAuthentication no" /etc/ssh/sshd_config && echo "PASS" || echo "FAIL"

echo -n "2. Root SSH login disabled: "
grep -q "^PermitRootLogin no" /etc/ssh/sshd_config && echo "PASS" || echo "FAIL"

echo -n "3. Firewall active: "
sudo ufw status | grep -q "Status: active" && echo "PASS" || echo "FAIL"

echo -n "4. fail2ban running: "
systemctl is-active --quiet fail2ban && echo "PASS" || echo "FAIL"

echo -n "5. Automatic updates enabled: "
[ -f /etc/apt/apt.conf.d/20auto-upgrades ] && grep -q "1" /etc/apt/apt.conf.d/20auto-upgrades && echo "PASS" || echo "FAIL"

echo -n "6. App containers running: "
cd ~/apps/mern-app && docker compose ps --status running | grep -q backend && echo "PASS" || echo "FAIL"

echo -n "7. SSL certificate valid: "
echo | openssl s_client -connect yourdomain.com:443 -servername yourdomain.com 2>/dev/null | openssl x509 -noout -checkend 604800 > /dev/null && echo "PASS (valid > 7 days)" || echo "FAIL or EXPIRING SOON"

echo -n "8. Backup cron job configured: "
crontab -l | grep -q "backup-mongo.sh" && echo "PASS" || echo "FAIL"

echo -n "9. Recent backup exists (within 25 hours): "
LATEST=$(aws s3 ls s3://your-mern-app-backups/mongo/ | sort | tail -1 | awk '{print $1" "$2}')
echo "Latest backup: $LATEST (verify manually it's recent)"

echo -n "10. Disk usage under 80%: "
USAGE=$(df / | tail -1 | awk '{print $5}' | tr -d '%')
[ "$USAGE" -lt 80 ] && echo "PASS ($USAGE%)" || echo "FAIL ($USAGE%)"

echo "=== Audit complete ==="
```

```bash
chmod +x ~/scripts/readiness-check.sh
~/scripts/readiness-check.sh
```

## Verification

Running `~/scripts/readiness-check.sh` should show PASS for all 10 checks. Any FAIL items should be addressed using the relevant earlier project/module before considering the server production-ready.

## Troubleshooting

- **Locked out after disabling password SSH auth**: ALWAYS test key-based auth in a SEPARATE terminal session BEFORE closing your current session — if locked out, AWS Console's "EC2 Instance Connect" or Session Manager can provide emergency access (Module 12/18 "break glass" access).
- **Backup script fails inside cron but works manually**: cron's minimal environment (Module 09/20) won't have `MONGO_PASSWORD` unless explicitly sourced — verify the crontab entry sources `.env` correctly with absolute paths.
- **`docker system prune` removes something still needed**: always run `docker system df` first and review what `prune` would remove; use `--filter` to target specific old resources rather than blanket pruning in production.

## What You Learned

- Applying the complete Module 20 production checklist end-to-end
- Automated, verified, off-site backups with tested restore procedures
- Writing actionable incident runbooks
- A self-auditing script — the kind of tool real production teams maintain and run regularly

**Previous:** [Project 9](./project-09-monitoring-setup.md) | **Next:** [Interview Preparation](../interview-preparation/README.md)

---

*Congratulations on completing all 10 projects! You've taken a Node.js API from a single `node server.js` command to a fully monitored, secured, backed-up, CI/CD-deployed production server on AWS — applying every concept from this 20-module course.*
