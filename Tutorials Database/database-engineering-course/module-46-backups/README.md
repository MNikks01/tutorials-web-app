# Module 46: Database Backups

## Introduction

Backups are your last line of defense against data loss. Hardware fails, humans make mistakes (DROP TABLE), software has bugs, and ransomware exists. A backup strategy that isn't tested is not a backup strategy.

## Why It Exists

Replication is NOT a backup. If someone runs `DELETE FROM users` on the primary, that DELETE replicates to all replicas. You need point-in-time recovery from a backup.

## Core Concepts

### Backup Types

```mermaid
graph TD
    subgraph "Backup Strategies"
        Full["Full Backup: Complete copy of all data"]
        Incremental["Incremental: Only changes since last backup"]
        Differential["Differential: Changes since last FULL backup"]
        Continuous["Continuous: WAL/oplog archiving"]
    end
    
    Full -->|"Monday"| Inc1["Incremental Tue"]
    Inc1 --> Inc2["Incremental Wed"]
    Inc2 --> Inc3["Incremental Thu"]
    Inc3 --> Full2["Full Friday"]
```

| Strategy | Size | Restore Speed | Backup Speed | Complexity |
|----------|------|--------------|-------------|-----------|
| **Full** | Large | Fast (one file) | Slow | Low |
| **Incremental** | Small | Slow (chain of backups) | Fast | Medium |
| **Differential** | Medium | Medium (full + one diff) | Medium | Medium |
| **Continuous (PITR)** | WAL/oplog size | Fast to any point | Continuous | High |

### PostgreSQL Backups

```bash
# Logical backup (pg_dump) — SQL dump, portable, slow for large DBs
pg_dump -h localhost -U postgres -d myapp -F custom -f /backups/myapp_$(date +%Y%m%d).dump

# Restore from logical backup
pg_restore -h localhost -U postgres -d myapp_restored /backups/myapp_20240115.dump

# Physical backup (pg_basebackup) — file-level copy, fast, same version only
pg_basebackup -h localhost -U replication -D /backups/base_$(date +%Y%m%d) -Ft -z -P

# Point-in-Time Recovery (PITR) — continuous WAL archiving
# postgresql.conf:
# archive_mode = on
# archive_command = 'cp %p /archive/wal/%f'
# Recovery: restore base backup + replay WAL to specific timestamp
```

### MongoDB Backups

```bash
# mongodump — logical backup
mongodump --uri="mongodb://localhost:27017/myapp" --out=/backups/mongo_$(date +%Y%m%d)

# mongorestore
mongorestore --uri="mongodb://localhost:27017/myapp_restored" /backups/mongo_20240115/myapp

# Point-in-Time with oplog
mongodump --uri="mongodb://localhost:27017" --oplog --out=/backups/mongo_pitr

# Cloud: MongoDB Atlas has automated backups with PITR (recommended)
```

### Redis Backups

```bash
# RDB snapshot (automatic or manual)
redis-cli BGSAVE
# Copies /var/lib/redis/dump.rdb

# AOF backup
cp /var/lib/redis/appendonly.aof /backups/redis_aof_$(date +%Y%m%d).aof

# For Redis Cluster: backup each node separately
```

### Automated Backup Script (Node.js)

```javascript
const { exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);
const cron = require('node-cron');

// Daily PostgreSQL backup at 2 AM
cron.schedule('0 2 * * *', async () => {
  const date = new Date().toISOString().split('T')[0];
  const filename = `/backups/pg_${date}.dump`;
  
  try {
    await execAsync(`pg_dump -h localhost -U postgres -d myapp -F custom -f ${filename}`);
    await execAsync(`aws s3 cp ${filename} s3://my-backups/postgresql/${filename}`);
    console.log(`Backup completed: ${filename}`);
    
    // Cleanup local backups older than 7 days
    await execAsync(`find /backups -name "pg_*.dump" -mtime +7 -delete`);
  } catch (error) {
    console.error('Backup failed:', error);
    // Alert via PagerDuty, Slack, etc.
  }
});
```

### The 3-2-1 Backup Rule

- **3** copies of your data
- **2** different storage media (disk + cloud)
- **1** offsite copy (different region/provider)

## Production Use Cases

### Backup Verification

```bash
# CRITICAL: A backup you haven't tested restoring is NOT a backup

# Weekly restore test
#!/bin/bash
set -e

# 1. Download latest backup
aws s3 cp s3://my-backups/postgresql/latest.dump /tmp/restore_test.dump

# 2. Create test database
psql -c "CREATE DATABASE restore_test"

# 3. Restore
pg_restore -d restore_test /tmp/restore_test.dump

# 4. Verify data
ROWS=$(psql -t -c "SELECT COUNT(*) FROM restore_test.public.users")
if [ "$ROWS" -lt 1000 ]; then
  echo "ALERT: Restore test failed — expected >1000 users, got $ROWS"
  exit 1
fi

# 5. Cleanup
psql -c "DROP DATABASE restore_test"
echo "Restore test passed: $ROWS users verified"
```

## Common Mistakes

1. **No backup testing** — discover your backup is corrupted during a real disaster
2. **Backups on the same disk** — disk failure loses data AND backups
3. **No offsite backups** — datacenter fire/flood destroys everything
4. **Not backing up configuration** — `postgresql.conf`, `pg_hba.conf` matter too
5. **Replication as backup** — `DELETE FROM users` replicates to all replicas
6. **No retention policy** — backups fill up disk; keep 7 daily, 4 weekly, 12 monthly

## Best Practices

1. Follow the 3-2-1 rule
2. Test restores weekly (automated)
3. Use PITR (WAL archiving) for RPO < 1 minute
4. Encrypt backups at rest and in transit
5. Monitor backup jobs — failed backups must alert immediately
6. Document and practice the restore procedure
7. Keep backups for compliance requirements (often 7 years for financial data)

## Interview Questions

1. **Q: What is your backup strategy for a production PostgreSQL database?**
   A: Daily pg_basebackup (physical) for fast full restores. Continuous WAL archiving for point-in-time recovery (RPO ~0). Store backups in S3 with cross-region replication. Automated weekly restore tests. Retention: 7 daily, 4 weekly, 12 monthly. Alert on backup failures. Encrypt backups with AES-256. Document restore procedure and practice quarterly.

2. **Q: What is the difference between RPO and RTO?**
   A: RPO (Recovery Point Objective) is how much data you can afford to lose — e.g., "last 5 minutes" means your backup must be no more than 5 minutes old. Continuous WAL archiving gives RPO ~0. RTO (Recovery Time Objective) is how long you can afford to be down — e.g., "recover within 1 hour." Physical backups restore faster than logical backups. Plan both and test them.

## Summary

Backups are insurance. You pay the cost (storage, compute, complexity) and hope you never need them. But when you do, the backup strategy is the difference between "we restored to 30 seconds before the incident" and "we lost 3 days of data." Test your restores.
