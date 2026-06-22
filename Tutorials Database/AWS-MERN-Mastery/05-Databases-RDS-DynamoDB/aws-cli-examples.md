# Module 05: Databases — AWS CLI Examples

## RDS CLI Commands

```bash
# List all RDS instances
aws rds describe-db-instances \
  --query 'DBInstances[*].{ID:DBInstanceIdentifier,Class:DBInstanceClass,Status:DBInstanceStatus,Engine:Engine,Endpoint:Endpoint.Address}' \
  --output table

# Get instance details
aws rds describe-db-instances --db-instance-identifier mern-postgres-dev

# Create snapshot (backup)
aws rds create-db-snapshot \
  --db-instance-identifier mern-postgres-dev \
  --db-snapshot-identifier mern-postgres-dev-$(date +%Y%m%d)

# Wait for snapshot to complete
aws rds wait db-snapshot-completed \
  --db-snapshot-identifier mern-postgres-dev-$(date +%Y%m%d)

# List snapshots
aws rds describe-db-snapshots \
  --db-instance-identifier mern-postgres-dev \
  --query 'DBSnapshots[*].{ID:DBSnapshotIdentifier,Status:Status,Created:SnapshotCreateTime}' \
  --output table

# Restore from snapshot (creates new instance)
aws rds restore-db-instance-from-db-snapshot \
  --db-instance-identifier mern-postgres-restored \
  --db-snapshot-identifier mern-postgres-dev-20241201 \
  --db-instance-class db.t3.micro

# Modify instance (e.g. upgrade class)
aws rds modify-db-instance \
  --db-instance-identifier mern-postgres-dev \
  --db-instance-class db.t3.small \
  --apply-immediately

# Stop instance (saves cost in dev, max 7 days then auto-starts)
aws rds stop-db-instance --db-instance-identifier mern-postgres-dev

# Start instance
aws rds start-db-instance --db-instance-identifier mern-postgres-dev

# Delete instance (no final snapshot for dev)
aws rds delete-db-instance \
  --db-instance-identifier mern-postgres-dev \
  --skip-final-snapshot
```

## DynamoDB CLI Commands

```bash
# List tables
aws dynamodb list-tables --output table

# Describe table (see schema, GSIs, billing mode)
aws dynamodb describe-table --table-name mern-sessions \
  --query 'Table.{Name:TableName,Status:TableStatus,Items:ItemCount,SizeBytes:TableSizeBytes}'

# Put item
aws dynamodb put-item \
  --table-name mern-sessions \
  --item '{
    "sessionId": {"S": "sess_test_001"},
    "userId": {"S": "user_123"},
    "data": {"M": {"preferences": {"M": {"theme": {"S": "dark"}}}}},
    "createdAt": {"N": "'$(date +%s)'"},
    "expiresAt": {"N": "'$(($(date +%s) + 86400))'"}
  }'

# Get item by primary key
aws dynamodb get-item \
  --table-name mern-sessions \
  --key '{"sessionId": {"S": "sess_test_001"}}'

# Update item (partial update)
aws dynamodb update-item \
  --table-name mern-sessions \
  --key '{"sessionId": {"S": "sess_test_001"}}' \
  --update-expression "SET #data.#prefs.#theme = :theme, updatedAt = :now" \
  --expression-attribute-names '{"#data":"data","#prefs":"preferences","#theme":"theme"}' \
  --expression-attribute-values '{":theme":{"S":"light"},":now":{"N":"'$(date +%s)'"}}'

# Delete item
aws dynamodb delete-item \
  --table-name mern-sessions \
  --key '{"sessionId": {"S": "sess_test_001"}}'

# Query by partition key (with optional SK filter)
aws dynamodb query \
  --table-name mern-content \
  --key-condition-expression "PK = :pk AND begins_with(SK, :prefix)" \
  --expression-attribute-values '{":pk":{"S":"USER#user_123"},":prefix":{"S":"POST#"}}' \
  --limit 10 \
  --scan-index-forward false  # newest first

# Query GSI
aws dynamodb query \
  --table-name mern-content \
  --index-name GSI1 \
  --key-condition-expression "GSI1PK = :pk" \
  --expression-attribute-values '{":pk":{"S":"CATEGORY#tech"}}' \
  --limit 20

# Scan (full table scan — use sparingly in production)
aws dynamodb scan \
  --table-name mern-sessions \
  --filter-expression "userId = :uid" \
  --expression-attribute-values '{":uid":{"S":"user_123"}}'

# Batch write (up to 25 items)
aws dynamodb batch-write-item --request-items '{
  "mern-sessions": [
    {"PutRequest": {"Item": {"sessionId": {"S": "sess_1"}, "userId": {"S": "u1"}, "expiresAt": {"N": "9999999999"}}}},
    {"DeleteRequest": {"Key": {"sessionId": {"S": "sess_old"}}}}
  ]
}'

# Get table metrics
aws cloudwatch get-metric-statistics \
  --namespace AWS/DynamoDB \
  --metric-name ConsumedReadCapacityUnits \
  --dimensions Name=TableName,Value=mern-sessions \
  --start-time $(date -u -d '1 hour ago' +%Y-%m-%dT%H:%M:%SZ) \
  --end-time $(date -u +%Y-%m-%dT%H:%M:%SZ) \
  --period 300 \
  --statistics Sum

# Enable Point-In-Time Recovery (PITR)
aws dynamodb update-continuous-backups \
  --table-name mern-content \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true

# Export table to S3 (for analytics/backup)
aws dynamodb export-table-to-point-in-time \
  --table-arn arn:aws:dynamodb:us-east-1:123456789:table/mern-content \
  --s3-bucket my-backup-bucket \
  --export-format DYNAMODB_JSON
```

## RDS Proxy CLI

```bash
# Create RDS Proxy (requires a secret in Secrets Manager with DB credentials)
aws rds create-db-proxy \
  --db-proxy-name mern-rds-proxy \
  --engine-family POSTGRESQL \
  --auth '[{"AuthScheme":"SECRETS","SecretArn":"arn:aws:secretsmanager:...","IAMAuth":"DISABLED"}]' \
  --role-arn arn:aws:iam::123456789:role/rds-proxy-role \
  --vpc-subnet-ids subnet-aaa subnet-bbb \
  --vpc-security-group-ids sg-xxx

# Register a target (the RDS instance)
aws rds register-db-proxy-targets \
  --db-proxy-name mern-rds-proxy \
  --db-instance-identifiers mern-postgres-dev

# Get proxy endpoint (use this instead of RDS endpoint)
aws rds describe-db-proxies --db-proxy-name mern-rds-proxy \
  --query 'DBProxies[0].Endpoint' --output text
```
