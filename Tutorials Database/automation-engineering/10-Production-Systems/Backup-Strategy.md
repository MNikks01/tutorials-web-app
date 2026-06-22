# Backup Strategy for Automation Systems

If your automation system goes down and you have no backup, you're rebuilding from scratch: recreating every workflow, re-entering every credential, reconstructing every configuration. That's days of work. A backup strategy takes a few hours to implement and can reduce recovery time to under an hour.

## What to Back Up

```
┌─────────────────────────────────────────────────────────────────┐
│                    Backup Components                            │
│                                                                 │
│  CRITICAL (loss is permanent / catastrophic)                   │
│  ├── PostgreSQL database                                       │
│  │     Contains: workflows, credentials (encrypted),           │
│  │               execution history, users, settings            │
│  └── N8N_ENCRYPTION_KEY                                        │
│        Without this, credentials in the DB are unreadable      │
│        Store SEPARATELY from the database backup               │
│                                                                 │
│  IMPORTANT (loss requires re-configuration)                    │
│  ├── Workflow JSON exports (human-readable, version-control)   │
│  ├── docker-compose.yml and .env template (not .env itself)    │
│  ├── nginx/nginx.conf                                          │
│  └── Custom node code (if any)                                 │
│                                                                 │
│  CONVENIENT (can be recreated, but takes time)                 │
│  ├── Grafana dashboards                                        │
│  ├── Prometheus alert rules                                    │
│  └── SSL certificates (can re-issue, but faster to backup)    │
└─────────────────────────────────────────────────────────────────┘
```

---

## Backup Schedule

| Item | Frequency | Retention | Method |
|------|-----------|-----------|--------|
| PostgreSQL (full) | Daily | 30 days | pg_dump + S3 |
| PostgreSQL (WAL/continuous) | Continuous | 7 days | pgBackRest or WAL-E |
| Workflow JSON exports | Daily | 90 days | n8n API + S3 |
| Encryption key | One-time + on rotation | Forever | Secrets Manager |
| Config files | On change | 30 versions | Git + S3 |
| Grafana dashboards | Weekly | 10 versions | Grafana API + S3 |

---

## Complete Backup Script

```bash
#!/bin/bash
# scripts/backup.sh
# Run daily via cron: 0 2 * * * /opt/n8n/scripts/backup.sh >> /var/log/n8n-backup.log 2>&1

set -euo pipefail

# ─── Configuration ────────────────────────────────────────────────
BACKUP_DIR="/opt/backups/n8n"
S3_BUCKET="${BACKUP_S3_BUCKET:-your-backup-bucket}"
S3_PREFIX="n8n-backups"
RETENTION_DAYS=30
DATE=$(date -u +%Y-%m-%dT%H-%M-%SZ)
LOG_PREFIX="[$(date -u +%Y-%m-%dT%H:%M:%SZ)] [backup]"

# Load environment (for DB credentials, etc.)
set -a
source /opt/n8n/.env
set +a

# ─── Helper Functions ─────────────────────────────────────────────
log() { echo "${LOG_PREFIX} $1"; }
error() { echo "${LOG_PREFIX} ERROR: $1" >&2; }

check_dependencies() {
    for cmd in docker aws gpg pg_dump; do
        command -v $cmd &>/dev/null || { error "Missing: $cmd"; exit 1; }
    done
}

send_healthcheck() {
    local status=$1
    if [ -n "${BACKUP_HEALTHCHECK_URL:-}" ]; then
        curl -s "${BACKUP_HEALTHCHECK_URL}/${status}" > /dev/null || true
    fi
}

# ─── Setup ────────────────────────────────────────────────────────
mkdir -p "${BACKUP_DIR}"
check_dependencies

log "Starting backup run: ${DATE}"
send_healthcheck "start"

# ─── 1. PostgreSQL Backup ─────────────────────────────────────────
log "Backing up PostgreSQL..."
PGDUMP_FILE="${BACKUP_DIR}/postgres-${DATE}.sql.gz"

docker exec n8n_postgres pg_dump \
    -U "${POSTGRES_USER}" \
    -d "${POSTGRES_DB}" \
    --format=custom \
    --compress=9 \
    --no-password \
    --verbose \
    2>/dev/null \
  | gzip \
  > "${PGDUMP_FILE}"

# Verify the dump is valid and non-empty
if [ ! -s "${PGDUMP_FILE}" ]; then
    error "PostgreSQL dump is empty! Aborting."
    send_healthcheck "fail"
    exit 1
fi

PGDUMP_SIZE=$(du -sh "${PGDUMP_FILE}" | cut -f1)
log "PostgreSQL dump: ${PGDUMP_SIZE}"

# ─── 2. Encrypt the Database Backup ──────────────────────────────
log "Encrypting backup..."
ENCRYPTED_FILE="${PGDUMP_FILE}.gpg"

# Encrypt with GPG using a passphrase from environment
echo "${BACKUP_ENCRYPTION_PASSWORD}" | gpg \
    --batch \
    --yes \
    --passphrase-fd 0 \
    --symmetric \
    --cipher-algo AES256 \
    --output "${ENCRYPTED_FILE}" \
    "${PGDUMP_FILE}"

# Remove unencrypted dump
rm "${PGDUMP_FILE}"
log "Encrypted: ${ENCRYPTED_FILE}"

# ─── 3. Export Workflows as JSON ─────────────────────────────────
log "Exporting workflow JSON..."
WORKFLOWS_FILE="${BACKUP_DIR}/workflows-${DATE}.json"

# Use n8n API to export all workflows
curl -sf \
    -H "X-N8N-API-KEY: ${N8N_API_KEY}" \
    "https://${N8N_HOST}/api/v1/workflows?limit=250" \
    -o "${WORKFLOWS_FILE}" \
    || { error "Failed to export workflows via API"; }

if [ -s "${WORKFLOWS_FILE}" ]; then
    WORKFLOW_COUNT=$(jq '.data | length' "${WORKFLOWS_FILE}")
    log "Exported ${WORKFLOW_COUNT} workflows"
    gzip "${WORKFLOWS_FILE}"
else
    error "Workflow export empty — skipping (n8n may be down)"
fi

# ─── 4. Back Up Docker Volumes ───────────────────────────────────
log "Backing up n8n data volume..."
VOLUME_FILE="${BACKUP_DIR}/n8n-data-${DATE}.tar.gz"

docker run --rm \
    -v n8n_data:/source:ro \
    -v "${BACKUP_DIR}:/backup" \
    alpine:latest \
    tar czf "/backup/n8n-data-${DATE}.tar.gz" -C /source .

log "Volume backup: $(du -sh ${VOLUME_FILE} | cut -f1)"

# ─── 5. Upload to S3 ─────────────────────────────────────────────
log "Uploading to S3..."

for file in "${BACKUP_DIR}"/*-"${DATE}"*; do
    if [ -f "$file" ]; then
        filename=$(basename "$file")
        s3_path="s3://${S3_BUCKET}/${S3_PREFIX}/${DATE}/${filename}"

        aws s3 cp "$file" "$s3_path" \
            --storage-class STANDARD_IA \
            --sse aws:kms \
            --metadata "backup-date=${DATE},host=$(hostname)" \
            && log "Uploaded: ${filename}" \
            || error "Failed to upload: ${filename}"
    fi
done

# ─── 6. Upload Encryption Key Metadata (NOT the key itself) ──────
# The actual key lives in AWS Secrets Manager — just record it's there
log "Verifying encryption key in Secrets Manager..."
aws secretsmanager describe-secret \
    --secret-id "n8n/encryption-key" \
    --query 'LastChangedDate' \
    --output text \
    || error "WARNING: Encryption key not found in Secrets Manager!"

# ─── 7. Clean Up Local Backups ───────────────────────────────────
log "Cleaning up local backups older than ${RETENTION_DAYS} days..."
find "${BACKUP_DIR}" -name "*.gpg" -mtime "+${RETENTION_DAYS}" -delete
find "${BACKUP_DIR}" -name "*.gz" -mtime "+${RETENTION_DAYS}" -delete
find "${BACKUP_DIR}" -name "*.json.gz" -mtime "+${RETENTION_DAYS}" -delete

# ─── 8. Clean Up S3 Backups ──────────────────────────────────────
log "Applying S3 lifecycle (handled by S3 lifecycle policy — see setup)"

# ─── 9. Verify Latest Backup Exists ──────────────────────────────
log "Verifying backup exists in S3..."
aws s3 ls "s3://${S3_BUCKET}/${S3_PREFIX}/${DATE}/" \
    | grep -c ".gpg" \
    || { error "No encrypted backup found in S3!"; send_healthcheck "fail"; exit 1; }

# ─── Done ─────────────────────────────────────────────────────────
log "Backup completed successfully"
send_healthcheck ""  # Send success ping

# ─── 10. Notify on Completion ────────────────────────────────────
if [ -n "${SLACK_WEBHOOK_URL:-}" ]; then
    curl -s -X POST "${SLACK_WEBHOOK_URL}" \
        -H 'Content-type: application/json' \
        -d "{\"text\": \":white_check_mark: n8n backup completed at ${DATE}\"}" \
        > /dev/null
fi
```

---

## S3 Bucket Setup

```bash
#!/bin/bash
# scripts/setup-s3-backup.sh
# Run once to configure S3 bucket with proper lifecycle and access controls

BUCKET_NAME="your-n8n-backups"
REGION="us-east-1"

# Create bucket
aws s3api create-bucket \
    --bucket "${BUCKET_NAME}" \
    --region "${REGION}" \
    --create-bucket-configuration LocationConstraint="${REGION}"

# Enable versioning (extra protection against accidental deletion)
aws s3api put-bucket-versioning \
    --bucket "${BUCKET_NAME}" \
    --versioning-configuration Status=Enabled

# Enable default encryption
aws s3api put-bucket-encryption \
    --bucket "${BUCKET_NAME}" \
    --server-side-encryption-configuration '{
        "Rules": [{
            "ApplyServerSideEncryptionByDefault": {
                "SSEAlgorithm": "aws:kms",
                "KMSMasterKeyID": "alias/aws/s3"
            },
            "BucketKeyEnabled": true
        }]
    }'

# Block all public access
aws s3api put-public-access-block \
    --bucket "${BUCKET_NAME}" \
    --public-access-block-configuration \
        BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# Lifecycle policy: move to Glacier after 30 days, delete after 1 year
aws s3api put-bucket-lifecycle-configuration \
    --bucket "${BUCKET_NAME}" \
    --lifecycle-configuration '{
        "Rules": [{
            "ID": "n8n-backup-lifecycle",
            "Status": "Enabled",
            "Prefix": "n8n-backups/",
            "Transitions": [
                {
                    "Days": 30,
                    "StorageClass": "GLACIER_IR"
                },
                {
                    "Days": 90,
                    "StorageClass": "DEEP_ARCHIVE"
                }
            ],
            "Expiration": {
                "Days": 365
            },
            "NoncurrentVersionExpiration": {
                "NoncurrentDays": 30
            }
        }]
    }'

echo "S3 bucket configured: ${BUCKET_NAME}"
```

---

## Automated Backup Scheduling

```bash
# Install cron job
crontab -e

# Add these lines:
# Daily database backup at 2am UTC
0 2 * * * /opt/n8n/scripts/backup.sh >> /var/log/n8n-backup.log 2>&1

# Weekly full backup with extra retention (Sundays at 3am)
0 3 * * 0 BACKUP_S3_BUCKET=your-weekly-bucket /opt/n8n/scripts/backup.sh >> /var/log/n8n-backup-weekly.log 2>&1

# Rotate log file monthly
0 0 1 * * mv /var/log/n8n-backup.log /var/log/n8n-backup-$(date +%Y%m).log && touch /var/log/n8n-backup.log
```

```bash
# Or with systemd timer (more reliable than cron)
# /etc/systemd/system/n8n-backup.service
[Unit]
Description=n8n Backup Service
After=docker.service

[Service]
Type=oneshot
ExecStart=/opt/n8n/scripts/backup.sh
User=root
StandardOutput=journal
StandardError=journal

# /etc/systemd/system/n8n-backup.timer
[Unit]
Description=Run n8n backup daily at 2am

[Timer]
OnCalendar=*-*-* 02:00:00
Persistent=true
RandomizedDelaySec=300  # Random 0-5 min delay to avoid thundering herd

[Install]
WantedBy=timers.target

# Enable and start
systemctl enable n8n-backup.timer
systemctl start n8n-backup.timer
systemctl list-timers n8n-backup.timer
```

---

## Testing Restores

A backup that hasn't been tested is not a backup. Test monthly:

```bash
#!/bin/bash
# scripts/test-restore.sh
# Run monthly in a staging environment to verify backups work

set -euo pipefail

DATE_TO_RESTORE="${1:-$(date -u -d 'yesterday' +%Y-%m-%d)}"
TEST_CONTAINER="n8n_restore_test"
TEST_NETWORK="restore_test_net"
S3_BUCKET="${BACKUP_S3_BUCKET:-your-backup-bucket}"

echo "=== Testing restore from ${DATE_TO_RESTORE} ==="

# 1. Find the latest backup from target date
BACKUP_KEY=$(aws s3 ls "s3://${S3_BUCKET}/n8n-backups/" \
    | grep "${DATE_TO_RESTORE}" \
    | grep ".sql.gz.gpg" \
    | sort -k1,2 \
    | tail -1 \
    | awk '{print $4}')

if [ -z "$BACKUP_KEY" ]; then
    echo "ERROR: No backup found for ${DATE_TO_RESTORE}"
    exit 1
fi
echo "Found backup: ${BACKUP_KEY}"

# 2. Download and decrypt backup
mkdir -p /tmp/restore-test
aws s3 cp "s3://${S3_BUCKET}/n8n-backups/${BACKUP_KEY}" /tmp/restore-test/backup.sql.gz.gpg

echo "${BACKUP_ENCRYPTION_PASSWORD}" | gpg \
    --batch \
    --passphrase-fd 0 \
    --decrypt \
    --output /tmp/restore-test/backup.sql.gz \
    /tmp/restore-test/backup.sql.gz.gpg

# 3. Start a test PostgreSQL container
docker network create "${TEST_NETWORK}" 2>/dev/null || true
docker run -d \
    --name "${TEST_CONTAINER}" \
    --network "${TEST_NETWORK}" \
    -e POSTGRES_PASSWORD=testpassword \
    -e POSTGRES_DB=n8n_restore_test \
    -e POSTGRES_USER=n8n_test \
    postgres:16-alpine

# 4. Wait for PostgreSQL to be ready
echo "Waiting for test database..."
sleep 10

# 5. Restore the dump
docker exec -i "${TEST_CONTAINER}" \
    pg_restore \
    --username=n8n_test \
    --dbname=n8n_restore_test \
    --no-password \
    --verbose \
    < <(gunzip -c /tmp/restore-test/backup.sql.gz)

# 6. Verify restore — count rows in key tables
echo "Verifying restore..."

WORKFLOW_COUNT=$(docker exec "${TEST_CONTAINER}" \
    psql -U n8n_test -d n8n_restore_test -t -c \
    "SELECT COUNT(*) FROM workflow_entity;" | tr -d ' ')

CREDENTIAL_COUNT=$(docker exec "${TEST_CONTAINER}" \
    psql -U n8n_test -d n8n_restore_test -t -c \
    "SELECT COUNT(*) FROM credentials_entity;" | tr -d ' ')

EXECUTION_COUNT=$(docker exec "${TEST_CONTAINER}" \
    psql -U n8n_test -d n8n_restore_test -t -c \
    "SELECT COUNT(*) FROM execution_entity;" | tr -d ' ')

echo "Restore verification:"
echo "  Workflows: ${WORKFLOW_COUNT}"
echo "  Credentials: ${CREDENTIAL_COUNT}"
echo "  Executions: ${EXECUTION_COUNT}"

if [ "$WORKFLOW_COUNT" -eq 0 ]; then
    echo "ERROR: No workflows in restored database — restore failed"
    RESULT="FAILED"
else
    echo "SUCCESS: Restore verified"
    RESULT="PASSED"
fi

# 7. Cleanup
docker stop "${TEST_CONTAINER}" && docker rm "${TEST_CONTAINER}"
docker network rm "${TEST_NETWORK}"
rm -rf /tmp/restore-test

# 8. Report result
echo "=== Restore Test ${RESULT} ==="

# Send to Slack
if [ -n "${SLACK_WEBHOOK_URL:-}" ]; then
    ICON=$([ "$RESULT" == "PASSED" ] && echo ":white_check_mark:" || echo ":x:")
    curl -s -X POST "${SLACK_WEBHOOK_URL}" \
        -H 'Content-type: application/json' \
        -d "{\"text\": \"${ICON} Backup restore test ${RESULT} for backup from ${DATE_TO_RESTORE}. Workflows: ${WORKFLOW_COUNT}, Credentials: ${CREDENTIAL_COUNT}\"}"
fi

[ "$RESULT" == "PASSED" ] || exit 1
```

---

## Restoration Procedures

### Full System Restore (after catastrophic failure)

```bash
#!/bin/bash
# scripts/restore.sh
# Usage: ./restore.sh 2024-01-15T02-00-00Z

set -euo pipefail

RESTORE_DATE="${1:?Usage: $0 <backup-date-prefix>}"
S3_BUCKET="${BACKUP_S3_BUCKET}"
N8N_DIR="/opt/n8n"

echo "=== FULL SYSTEM RESTORE ==="
echo "Restoring from: ${RESTORE_DATE}"
echo ""
read -p "This will STOP n8n and REPLACE all data. Continue? (yes/no): " confirm
[ "$confirm" == "yes" ] || exit 1

# Step 1: Stop all services
echo "[1/7] Stopping services..."
cd "${N8N_DIR}" && docker compose down

# Step 2: Download backup from S3
echo "[2/7] Downloading backup..."
mkdir -p /tmp/restore
aws s3 cp "s3://${S3_BUCKET}/n8n-backups/${RESTORE_DATE}/" /tmp/restore/ \
    --recursive \
    --include "*.gpg"
aws s3 cp "s3://${S3_BUCKET}/n8n-backups/${RESTORE_DATE}/" /tmp/restore/ \
    --recursive \
    --include "*.tar.gz"

# Step 3: Decrypt database backup
echo "[3/7] Decrypting backup..."
BACKUP_FILE=$(ls /tmp/restore/postgres-*.sql.gz.gpg | head -1)
echo "${BACKUP_ENCRYPTION_PASSWORD}" | gpg \
    --batch \
    --passphrase-fd 0 \
    --decrypt \
    --output /tmp/restore/database.sql.gz \
    "${BACKUP_FILE}"

# Step 4: Start database only
echo "[4/7] Starting database..."
docker compose up -d postgres
sleep 15  # Wait for postgres to be ready

# Step 5: Restore database
echo "[5/7] Restoring database..."
gunzip -c /tmp/restore/database.sql.gz | docker exec -i n8n_postgres \
    pg_restore \
    --username="${POSTGRES_USER}" \
    --dbname="${POSTGRES_DB}" \
    --clean \
    --if-exists \
    --no-password

# Step 6: Restore n8n data volume
echo "[6/7] Restoring n8n data volume..."
VOLUME_FILE=$(ls /tmp/restore/n8n-data-*.tar.gz | head -1)
if [ -f "${VOLUME_FILE}" ]; then
    docker run --rm \
        -v n8n_data:/target \
        -v /tmp/restore:/backup \
        alpine:latest \
        sh -c "rm -rf /target/* && tar xzf /backup/$(basename ${VOLUME_FILE}) -C /target"
fi

# Step 7: Start all services
echo "[7/7] Starting all services..."
docker compose up -d

# Verify
echo "Waiting for n8n to start..."
sleep 30
curl -sf https://automation.yourdomain.com/healthz && echo "n8n is healthy" || echo "WARNING: n8n may still be starting"

rm -rf /tmp/restore
echo "=== RESTORE COMPLETE ==="
echo "Verify the restoration by logging into n8n and checking:"
echo "  1. Workflows are present and correct"
echo "  2. Credentials can be tested (connection test)"
echo "  3. Scheduled workflows are active"
```

---

## Backup Monitoring and Alerting

```bash
# Monitor backup freshness — alert if last backup is older than 25 hours
# Add this Prometheus metric via a custom exporter or use a shell probe

# healthchecks.io configuration (simplest approach)
# 1. Create a check at healthchecks.io with period=1d, grace=2h
# 2. Add BACKUP_HEALTHCHECK_URL to .env
# 3. The backup.sh script already pings it on success

# Monitor S3 backup size trend (catch corruption/truncation)
aws s3api list-objects-v2 \
    --bucket "${S3_BUCKET}" \
    --prefix "n8n-backups/" \
    --query 'Contents[?contains(Key, `postgres`)].{Key:Key,Size:Size}' \
    --output table \
    | tail -10

# Alert if backup is suspiciously small (< 100KB means something went wrong)
LAST_BACKUP_SIZE=$(aws s3api list-objects-v2 \
    --bucket "${S3_BUCKET}" \
    --prefix "n8n-backups/" \
    --query 'sort_by(Contents[?contains(Key, `postgres`)], &LastModified)[-1].Size' \
    --output text)

if [ "${LAST_BACKUP_SIZE}" -lt 102400 ]; then
    echo "WARNING: Last backup is only ${LAST_BACKUP_SIZE} bytes — may be corrupted"
fi
```

---

## Common Mistakes

**1. Not backing up the encryption key separately from the database**
If you back up both to the same place, a stolen backup gives access to everything. The encryption key must be stored separately (secrets manager, printed in a physical safe, or split across two locations).

**2. Never testing restores**
Production data grows and changes. A restore script that worked 6 months ago may fail today due to schema changes or file size issues. Test monthly.

**3. Only backing up to local disk**
Local backups don't protect against disk failure, server loss, or accidental deletion. Always replicate to a separate cloud bucket.

**4. Backup without monitoring**
Cron jobs fail silently. Use Healthchecks.io or similar to alert when the backup hasn't run.

**5. Not encrypting backups**
Database backups contain all your credentials (encrypted with the n8n encryption key). The backup file itself should also be encrypted with a separate key before uploading to S3.

---

## Further Reading

- [PostgreSQL backup documentation](https://www.postgresql.org/docs/current/backup.html)
- [pgBackRest for continuous PostgreSQL backup](https://pgbackrest.org/)
- [AWS S3 Object Lock for immutable backups](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)
- [Healthchecks.io documentation](https://healthchecks.io/docs/)
- [3-2-1 backup strategy](https://www.backblaze.com/blog/the-3-2-1-backup-strategy/)
