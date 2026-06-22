# Module 05: Databases — Solutions

## Exercise 2 Solution: DynamoDB Table with GSI

```bash
aws dynamodb create-table \
  --table-name users-activity \
  --attribute-definitions \
    AttributeName=userId,AttributeType=S \
    AttributeName=timestamp,AttributeType=S \
    AttributeName=type,AttributeType=S \
  --key-schema \
    AttributeName=userId,KeyType=HASH \
    AttributeName=timestamp,KeyType=RANGE \
  --global-secondary-indexes '[{
    "IndexName": "type-timestamp-index",
    "KeySchema": [
      {"AttributeName":"type","KeyType":"HASH"},
      {"AttributeName":"timestamp","KeyType":"RANGE"}
    ],
    "Projection": {"ProjectionType":"ALL"}
  }]' \
  --billing-mode PAY_PER_REQUEST

aws dynamodb update-time-to-live \
  --table-name users-activity \
  --time-to-live-specification Enabled=true,AttributeName=expiresAt

aws dynamodb update-continuous-backups \
  --table-name users-activity \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true

# Insert sample items
for type in login login logout upload login; do
  aws dynamodb put-item --table-name users-activity --item "{
    \"userId\": {\"S\": \"user_$(shuf -i 1-3 -n 1)\"},
    \"timestamp\": {\"S\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"},
    \"type\": {\"S\": \"$type\"},
    \"expiresAt\": {\"N\": \"$(($(date +%s) + 604800))\"}
  }"
  sleep 1
done

# Query all logins via GSI (newest first)
aws dynamodb query \
  --table-name users-activity \
  --index-name type-timestamp-index \
  --key-condition-expression "#t = :type" \
  --expression-attribute-names '{"#t": "type"}' \
  --expression-attribute-values '{":type": {"S": "login"}}' \
  --scan-index-forward false
```

---

## Exercise 5 Solution: Single-Table Design

```
Table: blog-platform

Entity    │ PK              │ SK                      │ GSI1PK        │ GSI1SK
──────────┼─────────────────┼─────────────────────────┼───────────────┼─────────────────────────
User      │ USER#user_123   │ PROFILE                 │               │
Post      │ USER#user_123   │ POST#2024-01-15T10:00Z  │ CAT#tech      │ POST#2024-01-15T10:00Z
Post meta │ POST#post_abc   │ META                    │               │
Comment   │ POST#post_abc   │ COMMENT#2024-01-16T08Z  │               │
Like      │ POST#post_abc   │ LIKE#user_456           │               │

Access pattern mapping:
  1. Get user profile      → GetItem PK=USER#id SK=PROFILE
  2. Get user's posts      → Query PK=USER#id SK begins_with POST# (ScanIndexForward=false)
  3. Get post by ID        → GetItem PK=POST#id SK=META
  4. Get post comments     → Query PK=POST#id SK begins_with COMMENT# limit 20
  5. Check user liked post → GetItem PK=POST#id SK=LIKE#userId (item exists = liked)
  6. Get posts by category → GSI Query GSI1PK=CAT#tech (ScanIndexForward=false)
```

```bash
aws dynamodb create-table \
  --table-name blog-platform \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
    AttributeName=GSI1PK,AttributeType=S \
    AttributeName=GSI1SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --global-secondary-indexes '[{
    "IndexName": "GSI1",
    "KeySchema": [
      {"AttributeName":"GSI1PK","KeyType":"HASH"},
      {"AttributeName":"GSI1SK","KeyType":"RANGE"}
    ],
    "Projection": {"ProjectionType":"ALL"}
  }]' \
  --billing-mode PAY_PER_REQUEST
```

---

## Exercise 6: Connection Pool Calculation

**Formula:**
```
Total connections = num_ec2_instances × pm2_cluster_instances × pool_max

db.t3.micro max: ~34 connections
db.t3.small max: ~60 connections
db.t3.medium max: ~120 connections

Safe pool config for 1 EC2 + 4 PM2 workers:
  pool_max = floor(34 / 4) - 2 (buffer) = 6
  Total: 4 × 6 = 24 connections (safe headroom)

Safe config for ECS with 5 tasks:
  pool_max = floor(34 / 5) - 1 = 5
  Total: 5 × 5 = 25 connections

Best practice: use RDS Proxy
  App → Proxy (many connections)
  Proxy → RDS (efficiently pooled 15-20 connections)
  Allows unlimited app scaling without connection exhaustion
```

---

## Troubleshooting Common Issues

**Connection refused from EC2 to RDS:**
```bash
# Check security group allows port 5432 from EC2's SG
aws ec2 describe-security-groups --group-ids $DB_SG \
  --query 'SecurityGroups[0].IpPermissions'

# Check the DB is in 'available' state
aws rds describe-db-instances --db-instance-identifier mern-postgres-dev \
  --query 'DBInstances[0].DBInstanceStatus'

# Test network reachability (from EC2)
nc -zv YOUR-RDS-ENDPOINT 5432
```

**DynamoDB ResourceNotFoundException:**
```bash
# Table might be in a different region
aws dynamodb list-tables --region us-east-1

# Check your SDK region matches
echo $AWS_REGION  # or check DynamoDBClient({ region: ... })
```

**pg Pool: too many clients:**
```
Error: too many clients already
```
This means pool_max is set too high and you've hit the RDS connection limit.
Fix: reduce `pool_max`, or add RDS Proxy.

**DynamoDB ProvisionedThroughputExceededException:**
You're using provisioned billing mode and hitting the WCU/RCU limit.
Fix: switch to on-demand billing (`PAY_PER_REQUEST`) for dev/variable traffic.
