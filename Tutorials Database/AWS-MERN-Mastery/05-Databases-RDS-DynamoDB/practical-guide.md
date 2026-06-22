# Module 05: Databases — Practical Guide

## RDS PostgreSQL Setup

### Step 1: Create a DB Subnet Group

```bash
# Get your VPC's private subnet IDs
VPC_ID=$(aws ec2 describe-vpcs --filters Name=isDefault,Values=true \
  --query 'Vpcs[0].VpcId' --output text)

SUBNET_IDS=$(aws ec2 describe-subnets \
  --filters Name=vpc-id,Values=$VPC_ID \
  --query 'Subnets[*].SubnetId' --output json)

aws rds create-db-subnet-group \
  --db-subnet-group-name mern-db-subnets \
  --db-subnet-group-description "MERN app DB subnets" \
  --subnet-ids $(echo $SUBNET_IDS | jq -r '.[]') 
```

### Step 2: Create RDS Security Group

```bash
# DB security group: only allow inbound from app security group
DB_SG=$(aws ec2 create-security-group \
  --group-name mern-db-sg \
  --description "MERN app database SG" \
  --vpc-id $VPC_ID \
  --query 'GroupId' --output text)

APP_SG="sg-xxxxxxxx"  # Your EC2/ECS security group ID

aws ec2 authorize-security-group-ingress \
  --group-id $DB_SG \
  --protocol tcp --port 5432 \
  --source-group $APP_SG
```

### Step 3: Store DB Password in Secrets Manager

```bash
aws secretsmanager create-secret \
  --name "mern-app/rds-password" \
  --description "RDS master password" \
  --secret-string '{"username":"mernapp","password":"CHANGE_ME_strong_random_password_32_chars"}'
```

### Step 4: Create RDS Instance

```bash
DB_PASSWORD=$(aws secretsmanager get-secret-value \
  --secret-id "mern-app/rds-password" \
  --query 'SecretString' --output text | jq -r '.password')

aws rds create-db-instance \
  --db-instance-identifier mern-postgres-dev \
  --db-instance-class db.t3.micro \
  --engine postgres \
  --engine-version "15.4" \
  --master-username mernapp \
  --master-user-password "$DB_PASSWORD" \
  --allocated-storage 20 \
  --storage-type gp3 \
  --db-subnet-group-name mern-db-subnets \
  --vpc-security-group-ids $DB_SG \
  --no-publicly-accessible \
  --backup-retention-period 7 \
  --deletion-protection \
  --tags Key=Environment,Value=dev
```

### Step 5: Wait for the Instance and Get Endpoint

```bash
aws rds wait db-instance-available --db-instance-identifier mern-postgres-dev

aws rds describe-db-instances \
  --db-instance-identifier mern-postgres-dev \
  --query 'DBInstances[0].Endpoint.{Host:Address,Port:Port}'
```

---

## DynamoDB Table Setup

### Create a Session/Cache Table

```bash
aws dynamodb create-table \
  --table-name mern-sessions \
  --attribute-definitions \
    AttributeName=sessionId,AttributeType=S \
  --key-schema \
    AttributeName=sessionId,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST \
  --tags Key=Environment,Value=dev

# Add TTL (sessions auto-expire)
aws dynamodb update-time-to-live \
  --table-name mern-sessions \
  --time-to-live-specification Enabled=true,AttributeName=expiresAt
```

### Create a Multi-Access-Pattern Table (Posts + Likes)

```bash
aws dynamodb create-table \
  --table-name mern-content \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
    AttributeName=GSI1PK,AttributeType=S \
    AttributeName=GSI1SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --global-secondary-indexes '[
    {
      "IndexName": "GSI1",
      "KeySchema": [
        {"AttributeName":"GSI1PK","KeyType":"HASH"},
        {"AttributeName":"GSI1SK","KeyType":"RANGE"}
      ],
      "Projection": {"ProjectionType":"ALL"}
    }
  ]' \
  --billing-mode PAY_PER_REQUEST
```

---

## Connecting from Node.js

### RDS Connection Test

```bash
# SSH to EC2, test connection
psql -h YOUR-RDS-ENDPOINT -U mernapp -d postgres
# Enter password when prompted
\l   # List databases
\q   # Quit
```

### DynamoDB Connection Test

```bash
# From EC2 with IAM role (no credentials needed)
aws dynamodb describe-table --table-name mern-sessions --region us-east-1
```

---

## Common Operations

### PostgreSQL (via psql or node-postgres)

```sql
-- Create application database and user
CREATE DATABASE mernapp;
CREATE USER app_user WITH ENCRYPTED PASSWORD 'strong_password';
GRANT ALL PRIVILEGES ON DATABASE mernapp TO app_user;

-- Connect to new database
\c mernapp

-- Create tables (example)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_users_email ON users(email);
```

### DynamoDB Item Operations

```bash
# Put item
aws dynamodb put-item --table-name mern-sessions --item '{
  "sessionId": {"S": "sess_abc123"},
  "userId": {"S": "user_456"},
  "data": {"M": {"cart": {"L": []}}},
  "expiresAt": {"N": "1735689600"}
}'

# Get item
aws dynamodb get-item --table-name mern-sessions \
  --key '{"sessionId": {"S": "sess_abc123"}}'

# Query items with GSI
aws dynamodb query --table-name mern-content \
  --index-name GSI1 \
  --key-condition-expression "GSI1PK = :pk" \
  --expression-attribute-values '{":pk": {"S": "USER#user_456"}}'
```
