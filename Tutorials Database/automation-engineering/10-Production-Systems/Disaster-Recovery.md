# Disaster Recovery for Automation Systems

Disaster recovery is not about preventing failures — it's about how fast you recover when they happen. For automation systems, a "disaster" could be a corrupted database, a server that won't boot, an accidental workflow deletion, or an entire data center going offline.

## Recovery Objectives

Define these before an incident, not during:

```
RPO (Recovery Point Objective) — How much data loss is acceptable?
  "We can tolerate losing up to 1 hour of execution history"
  → Requires backups every hour (or continuous WAL shipping)
  
RTO (Recovery Time Objective) — How long can the system be down?
  "We must restore automation within 2 hours of declaring an incident"
  → Requires a tested runbook, pre-staged infrastructure, and rehearsed team

Example targets by system criticality:

  Tier 1 — Business Critical (payment processing, customer onboarding)
    RPO: 15 minutes
    RTO: 30 minutes
    Strategy: Active-passive multi-region, real-time replication

  Tier 2 — Operational (internal reporting, data sync)
    RPO: 1 hour
    RTO: 2 hours  
    Strategy: Single region, hourly backups, tested runbooks

  Tier 3 — Convenience (notifications, analytics enrichment)
    RPO: 24 hours
    RTO: 8 hours
    Strategy: Daily backups, documented rebuild process
```

---

## Failure Scenarios and Responses

```
Scenario 1: Workflow deleted accidentally
  Cause: User error in n8n UI
  Recovery: Restore workflow JSON from daily backup
  RTO: 5-15 minutes
  Data loss: Changes since last backup

Scenario 2: n8n container crash loop
  Cause: Bad update, memory OOM, config error
  Recovery: Roll back Docker image, or restart with last known config
  RTO: 5-30 minutes
  Data loss: None (database intact)

Scenario 3: PostgreSQL data corruption
  Cause: Unclean shutdown, disk error, bug
  Recovery: Restore from latest verified backup
  RTO: 30-90 minutes depending on DB size
  Data loss: Time since last backup

Scenario 4: Host server failure
  Cause: Hardware failure, cloud instance termination
  Recovery: Provision new server, restore from S3
  RTO: 1-4 hours (mostly provisioning time)
  Data loss: Time since last backup

Scenario 5: Data center/region outage
  Cause: AWS/GCP region failure, power, connectivity
  Recovery: Failover to secondary region
  RTO: 15-60 minutes (with active-passive setup)
  Data loss: Time since last replication sync
```

---

## Multi-Region Architecture (Active-Passive)

```
Primary Region (us-east-1)                  DR Region (us-west-2)
─────────────────────────────               ─────────────────────
                                            
┌───────────────────────────┐               ┌──────────────────────┐
│  n8n (active)             │               │  n8n (standby)       │
│  PostgreSQL (primary)     │──replication─▶│  PostgreSQL (replica)│
│  Redis (primary)          │               │  Redis (warm)        │
│  nginx                    │               │  nginx               │
└───────────────────────────┘               └──────────────────────┘
          │                                           │
          ▼                                           ▼
   Route 53 Health Check                      Route 53 Failover
   automation.domain.com                      (activates on failure)
   
S3 (us-east-1) ───replication───▶ S3 (us-west-2)
Backups stored in both regions
```

### PostgreSQL Streaming Replication

```bash
# On primary PostgreSQL server
# In postgresql.conf:
wal_level = replica
max_wal_senders = 3
max_replication_slots = 3
hot_standby = on

# Create replication user
docker exec -it n8n_postgres psql -U postgres -c "
  CREATE USER replication_user WITH REPLICATION ENCRYPTED PASSWORD 'strong-password';
"

# In pg_hba.conf (add to postgres container):
host replication replication_user DR_SERVER_IP/32 scram-sha-256

# On standby server:
# docker-compose.yml for standby postgres
services:
  postgres:
    image: postgres:16-alpine
    environment:
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
    command: |
      bash -c "
        until pg_basebackup -h PRIMARY_HOST -U replication_user -D /var/lib/postgresql/data -P -R; do
          echo 'Waiting for primary...'
          sleep 5
        done
        postgres
      "
    volumes:
      - postgres_standby_data:/var/lib/postgresql/data
```

### S3 Cross-Region Replication

```bash
# Enable cross-region replication for backup bucket
aws s3api put-bucket-replication \
    --bucket "primary-backup-bucket" \
    --replication-configuration '{
        "Role": "arn:aws:iam::ACCOUNT:role/s3-replication-role",
        "Rules": [{
            "ID": "n8n-dr-replication",
            "Status": "Enabled",
            "Filter": {
                "Prefix": "n8n-backups/"
            },
            "Destination": {
                "Bucket": "arn:aws:s3:::dr-backup-bucket",
                "StorageClass": "STANDARD_IA",
                "ReplicationTime": {
                    "Status": "Enabled",
                    "Time": {"Minutes": 15}
                }
            },
            "DeleteMarkerReplication": {
                "Status": "Disabled"
            }
        }]
    }'
```

---

## DR Runbook Template

Copy this and fill in your specific values. Keep it in a place accessible even when your primary system is down (Google Docs, Notion, printed copy).

```
╔═══════════════════════════════════════════════════════════════════╗
║          AUTOMATION SYSTEM DISASTER RECOVERY RUNBOOK             ║
║          Last Updated: [DATE]  Owner: [TEAM/PERSON]              ║
╚═══════════════════════════════════════════════════════════════════╝

SYSTEM: n8n Automation Platform
PRIMARY URL: https://automation.yourdomain.com
DR URL: https://dr-automation.yourdomain.com
BACKUP BUCKET: s3://your-n8n-backups/n8n-backups/

CONTACTS:
  Primary On-Call: [Name] [Phone] [Email]
  Secondary On-Call: [Name] [Phone] [Email]
  Database Admin: [Name] [Phone] [Email]
  Management Escalation: [Name] [Phone] [Email]

COMMUNICATION CHANNEL: #incident-automation in Slack
STATUS PAGE: https://status.yourdomain.com

════════════════════════════════════════════════════════════════════
SCENARIO 1: WORKFLOW ACCIDENTALLY DELETED
════════════════════════════════════════════════════════════════════

Symptoms: User reports missing workflow, executions stopped unexpectedly

Estimated RTO: 5-15 minutes

Steps:
  1. Identify which workflow was deleted (check n8n audit logs or ask reporter)
     Command: docker logs n8n_app --since "1h" | grep -i "deleted\|removed"

  2. Find latest backup containing that workflow
     Command: aws s3 ls s3://your-n8n-backups/n8n-backups/ --recursive | grep "workflows-"

  3. Download and decompress workflow export
     Command: 
       aws s3 cp s3://your-n8n-backups/n8n-backups/LATEST/workflows-*.json.gz /tmp/
       gunzip /tmp/workflows-*.json.gz

  4. Extract the specific workflow
     Command: jq '.data[] | select(.name == "WORKFLOW_NAME")' /tmp/workflows-*.json > /tmp/workflow.json

  5. Import via n8n API
     Command:
       curl -X POST \
         -H "X-N8N-API-KEY: $N8N_API_KEY" \
         -H "Content-Type: application/json" \
         -d @/tmp/workflow.json \
         https://automation.yourdomain.com/api/v1/workflows

  6. Verify workflow appears in UI and activate it

  7. Run a test execution to confirm it works

  8. Write incident report (template at bottom of this runbook)

════════════════════════════════════════════════════════════════════
SCENARIO 2: n8n APPLICATION FAILURE (container crash/restart loop)
════════════════════════════════════════════════════════════════════

Symptoms: n8n UI unreachable, health check fails, containers restarting

Estimated RTO: 15-30 minutes

Steps:
  1. Check container status and logs
     Command:
       docker compose ps
       docker compose logs n8n --tail 100

  2. Check for OOM kill
     Command: dmesg | grep -i "killed\|oom" | tail -20

  3. Check disk space (full disk causes many issues)
     Command: df -h && docker system df

  4. If OOM: increase container memory limit in docker-compose.yml, restart
     Command:
       # Edit docker-compose.yml: deploy.resources.limits.memory: 4G
       docker compose up -d --no-deps n8n

  5. If bad update: roll back to previous image
     Command:
       # Find previous version
       docker images docker.n8n.io/n8nio/n8n
       # Update docker-compose.yml with specific version
       # e.g., image: docker.n8n.io/n8nio/n8n:1.29.1
       docker compose up -d --no-deps n8n

  6. If config error: check environment variables
     Command:
       docker inspect n8n_app | jq '.[0].Config.Env'
       # Verify N8N_ENCRYPTION_KEY, DB credentials are set

  7. Verify recovery
     Command: curl -f https://automation.yourdomain.com/healthz

  8. Check that workflows are running (look at queue depth dropping)

════════════════════════════════════════════════════════════════════
SCENARIO 3: DATABASE FAILURE / CORRUPTION
════════════════════════════════════════════════════════════════════

Symptoms: n8n reports database connection errors, workflows not executing

Estimated RTO: 30-90 minutes

⚠️  DO NOT restart postgres repeatedly if corruption is suspected — 
    you may overwrite recovery-able WAL files.

Steps:
  1. Stop n8n to prevent additional writes
     Command: docker compose stop n8n n8n_worker

  2. Check postgres logs for error type
     Command: docker compose logs postgres --tail 200

  3. Attempt postgres recovery (if crash, not corruption)
     Command:
       docker compose restart postgres
       sleep 10
       docker exec n8n_postgres pg_isready -U n8n

  4. If unrecoverable: locate latest valid backup
     Command:
       aws s3 ls s3://your-n8n-backups/n8n-backups/ | sort -k1,2 | tail -10

  5. RECORD CURRENT TIME — this is your maximum data loss window
     Time noted: ____________________

  6. Run restore script
     Command: /opt/n8n/scripts/restore.sh YYYY-MM-DDTHH-MM-SSZ

  7. Verify row counts match expectations (see baseline below)
     Baseline (update after each major change):
       Workflows: approximately ___
       Credentials: approximately ___
     Command:
       docker exec n8n_postgres psql -U n8n -d n8n -c \
         "SELECT 'workflows' as t, COUNT(*) FROM workflow_entity
          UNION ALL
          SELECT 'credentials', COUNT(*) FROM credentials_entity;"

  8. Start n8n and verify functionality
     Command: docker compose up -d

  9. Notify stakeholders of data loss window (Step 5 time → last backup time)

════════════════════════════════════════════════════════════════════
SCENARIO 4: COMPLETE SERVER FAILURE
════════════════════════════════════════════════════════════════════

Symptoms: Server unreachable via SSH, cloud console shows instance terminated

Estimated RTO: 1-4 hours

Steps:
  1. Declare incident in #incident-automation Slack
     Message: "🔴 INCIDENT: n8n production server offline. Starting recovery. ETA: [X hours]"

  2. Provision new server
     Method A — Terraform (fastest if configured):
       cd /path/to/terraform
       terraform apply -var="instance_type=t3.xlarge"
     
     Method B — Cloud console:
       - Region: us-east-1
       - Instance type: t3.xlarge (4 vCPU, 16GB)
       - AMI: Ubuntu 22.04 LTS
       - Storage: 100GB gp3
       - Security group: n8n-production (pre-existing)
       - Key pair: n8n-production

  3. Install Docker on new server
     Command:
       curl -fsSL https://get.docker.com | sh
       apt install docker-compose-plugin -y
       systemctl enable docker

  4. Clone configuration from Git
     Command:
       git clone git@github.com:yourorg/n8n-config.git /opt/n8n
       cd /opt/n8n

  5. Restore .env from AWS Secrets Manager
     Command:
       aws secretsmanager get-secret-value \
         --secret-id "n8n/production-env" \
         --query SecretString \
         --output text > .env

  6. Run restore script pointing at latest S3 backup
     Command: ./scripts/restore.sh $(aws s3 ls s3://your-n8n-backups/n8n-backups/ | sort | tail -1 | awk '{print $NF}')

  7. Update DNS to point to new server IP
     Command:
       aws route53 change-resource-record-sets \
         --hosted-zone-id Z1234567890 \
         --change-batch '{"Changes":[{"Action":"UPSERT","ResourceRecordSet":{"Name":"automation.yourdomain.com.","Type":"A","TTL":60,"ResourceRecords":[{"Value":"NEW_IP"}]}}]}'

  8. Verify and communicate restoration
     Command: curl -f https://automation.yourdomain.com/healthz
     Message: "✅ RESOLVED: n8n restored. Downtime: [duration]. Data loss: [none / X minutes]"

════════════════════════════════════════════════════════════════════
INCIDENT REPORT TEMPLATE
════════════════════════════════════════════════════════════════════

Date/Time: 
Duration of Impact:
Incident Commander:
Systems Affected:

Timeline:
  [TIME] - Incident detected
  [TIME] - On-call notified
  [TIME] - Investigation started
  [TIME] - Root cause identified
  [TIME] - Mitigation applied
  [TIME] - Service restored
  [TIME] - All clear declared

Root Cause:

Impact:
  - Workflows affected:
  - Data lost (if any):
  - Users impacted:

Resolution:

Action Items (to prevent recurrence):
  1. [Action] - Owner: [Name] - Due: [Date]
  2. [Action] - Owner: [Name] - Due: [Date]
```

---

## Failover Automation Script

For Tier 1 systems, automate the failover decision:

```bash
#!/bin/bash
# scripts/check-and-failover.sh
# Run every 2 minutes from DR region via cron or Lambda

PRIMARY_URL="https://automation.yourdomain.com/healthz"
DR_URL="https://dr-automation.yourdomain.com/healthz"
ROUTE53_ZONE_ID="Z1234567890"
PRIMARY_IP="1.2.3.4"
DR_IP="5.6.7.8"
FAILURE_COUNT_FILE="/tmp/primary_failures"
FAILURE_THRESHOLD=3

check_health() {
    local url=$1
    curl -sf --max-time 10 "$url" > /dev/null 2>&1
    return $?
}

get_failure_count() {
    cat "${FAILURE_COUNT_FILE}" 2>/dev/null || echo 0
}

increment_failures() {
    local count=$(get_failure_count)
    echo $((count + 1)) > "${FAILURE_COUNT_FILE}"
    echo $((count + 1))
}

reset_failures() {
    echo 0 > "${FAILURE_COUNT_FILE}"
}

trigger_failover() {
    echo "$(date): TRIGGERING FAILOVER to DR region"

    # Update Route 53 to point to DR
    aws route53 change-resource-record-sets \
        --hosted-zone-id "${ROUTE53_ZONE_ID}" \
        --change-batch "{
            \"Changes\": [{
                \"Action\": \"UPSERT\",
                \"ResourceRecordSet\": {
                    \"Name\": \"automation.yourdomain.com.\",
                    \"Type\": \"A\",
                    \"TTL\": 60,
                    \"ResourceRecords\": [{\"Value\": \"${DR_IP}\"}]
                }
            }]
        }"

    # Notify
    curl -s -X POST "${SLACK_WEBHOOK_URL}" \
        -H 'Content-type: application/json' \
        -d '{"text": ":rotating_light: FAILOVER: n8n primary failed health checks. Traffic routed to DR region."}'

    # Start DR n8n if not running (requires DR server to be pre-provisioned)
    ssh -i /opt/n8n/dr-key.pem ubuntu@${DR_IP} 'cd /opt/n8n && docker compose up -d'
}

# Main check
if check_health "${PRIMARY_URL}"; then
    echo "$(date): Primary healthy"
    reset_failures
else
    failures=$(increment_failures)
    echo "$(date): Primary failed (failure ${failures}/${FAILURE_THRESHOLD})"

    if [ "$failures" -ge "${FAILURE_THRESHOLD}" ]; then
        trigger_failover
    fi
fi
```

---

## DR Testing Schedule

Regular testing is the only way to know your runbook actually works:

```
Monthly:
  □ Restore a single workflow from backup (5 minutes)
  □ Verify backup exists in S3 and is recent
  □ Test backup decryption

Quarterly:
  □ Full restore test in staging environment
  □ Walk through complete Scenario 4 runbook (tabletop exercise)
  □ Update baseline metrics in runbook (workflow count, etc.)
  □ Test DNS failover (if multi-region)

Annually:
  □ Full DR drill — activate DR environment for 1 hour
  □ Measure actual RTO vs. target RTO
  □ Update RTO/RPO targets if business requirements changed
  □ Review and update all runbooks
  □ Rotate backup encryption password
```

```bash
# Monthly backup verification script
#!/bin/bash
# scripts/monthly-dr-test.sh

echo "=== Monthly DR Test - $(date) ==="

# 1. Verify backup exists and is recent
LATEST_BACKUP=$(aws s3 ls s3://your-n8n-backups/n8n-backups/ | sort | tail -1)
BACKUP_DATE=$(echo $LATEST_BACKUP | awk '{print $1}')
DAYS_OLD=$(( ($(date +%s) - $(date -d $BACKUP_DATE +%s)) / 86400 ))

if [ $DAYS_OLD -gt 2 ]; then
    echo "FAIL: Latest backup is ${DAYS_OLD} days old"
else
    echo "PASS: Latest backup is ${DAYS_OLD} days old"
fi

# 2. Test decryption
aws s3 cp $(echo $LATEST_BACKUP | awk '{print $NF}') /tmp/test-backup.gpg 2>/dev/null
echo "${BACKUP_ENCRYPTION_PASSWORD}" | gpg --batch --passphrase-fd 0 \
    --decrypt /tmp/test-backup.gpg > /tmp/test-backup.sql.gz 2>/dev/null \
    && echo "PASS: Backup decryption successful" \
    || echo "FAIL: Backup decryption failed"

# 3. Verify encryption key in Secrets Manager
aws secretsmanager describe-secret --secret-id "n8n/encryption-key" > /dev/null 2>&1 \
    && echo "PASS: Encryption key accessible in Secrets Manager" \
    || echo "FAIL: Cannot access encryption key in Secrets Manager"

# 4. Test DR connectivity
if [ -n "${DR_SERVER_IP:-}" ]; then
    ssh -i /opt/n8n/dr-key.pem -o ConnectTimeout=10 ubuntu@${DR_SERVER_IP} 'docker ps' > /dev/null 2>&1 \
        && echo "PASS: DR server accessible" \
        || echo "FAIL: Cannot reach DR server"
fi

rm -f /tmp/test-backup.gpg /tmp/test-backup.sql.gz
echo "=== Monthly DR Test Complete ==="
```

---

## Common Mistakes

**1. Runbooks only in the system that's down**
If your runbook is in n8n itself or on the same server that failed, it's useless during an incident. Store runbooks in Google Docs, Notion, or printed copies.

**2. Untested failover procedures**
Every manual step in a runbook takes 3x longer during an actual incident due to stress and unfamiliarity. Run tabletop exercises quarterly.

**3. RTO/RPO targets set without stakeholder input**
Ops team sets RTO of 4 hours. Business says they'll lose $50k/hour of downtime. These must be aligned and reflected in infrastructure investment.

**4. No communication plan during incidents**
Who do you notify? When? What do you say? Having this decided in advance prevents chaos.

**5. Single person who knows the DR procedure**
Document everything so any engineer on-call can execute the runbook, not just the one person who set it all up.

---

## Further Reading

- [Google SRE Book — Managing Incidents](https://sre.google/sre-book/managing-incidents/)
- [AWS Well-Architected Framework — Reliability Pillar](https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/welcome.html)
- [PostgreSQL High Availability Guide](https://www.postgresql.org/docs/current/high-availability.html)
- [Chaos Engineering principles](https://principlesofchaos.org/)
- [PagerDuty Incident Response Guide](https://response.pagerduty.com/)
