# Module 14 — Real Projects: AWS CLI Examples

## Infrastructure Setup (All Projects)

```bash
# Create a shared ECS cluster for all 5 projects
aws ecs create-cluster \
  --cluster-name mern-projects \
  --capacity-providers FARGATE FARGATE_SPOT \
  --default-capacity-provider-strategy \
    capacityProvider=FARGATE,weight=1,base=1 \
    capacityProvider=FARGATE_SPOT,weight=4

# Create ECR repos (one per project)
for PROJECT in blog-platform ecommerce-api realtime-chat file-sharing multi-tenant-saas; do
  aws ecr create-repository \
    --repository-name "mern-projects/$PROJECT" \
    --image-tag-mutability IMMUTABLE \
    --image-scanning-configuration scanOnPush=true
done

# Create log groups
for PROJECT in blog-platform ecommerce-api realtime-chat file-sharing multi-tenant-saas; do
  aws logs create-log-group \
    --log-group-name "/ecs/mern-projects/$PROJECT"
  aws logs put-retention-policy \
    --log-group-name "/ecs/mern-projects/$PROJECT" \
    --retention-in-days 30
done
```

---

## Project 01 — Blog Platform CLI

```bash
# Create S3 bucket for blog images
aws s3api create-bucket \
  --bucket mern-blog-uploads \
  --region us-east-1

aws s3api put-public-access-block \
  --bucket mern-blog-uploads \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

aws s3api put-bucket-cors --bucket mern-blog-uploads \
  --cors-configuration '{
    "CORSRules": [{
      "AllowedOrigins": ["https://yourblog.com"],
      "AllowedMethods": ["GET","PUT","HEAD"],
      "AllowedHeaders": ["*"],
      "MaxAgeSeconds": 3000
    }]
  }'

# Store MongoDB Atlas URI
aws secretsmanager create-secret \
  --name "production/blog-platform/mongodb" \
  --description "MongoDB Atlas URI" \
  --secret-string '{"uri":"mongodb+srv://user:password@cluster.mongodb.net/blog"}'

# Check blog posts in MongoDB via ECS Exec
aws ecs execute-command \
  --cluster mern-projects \
  --task $(aws ecs list-tasks --cluster mern-projects --service-name blog-platform --query "taskArns[0]" --output text) \
  --container blog-platform \
  --interactive \
  --command "/bin/sh"
```

---

## Project 02 — E-Commerce: DynamoDB Setup

```bash
# Create DynamoDB cart table
aws dynamodb create-table \
  --table-name mern-ecommerce-cart \
  --billing-mode PAY_PER_REQUEST \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --tags Key=Project,Value=ecommerce

# Enable TTL (cart items expire after 7 days)
aws dynamodb update-time-to-live \
  --table-name mern-ecommerce-cart \
  --time-to-live-specification "Enabled=true, AttributeName=TTL"

# Enable Point-in-Time Recovery
aws dynamodb update-continuous-backups \
  --table-name mern-ecommerce-cart \
  --point-in-time-recovery-specification PointInTimeRecoveryEnabled=true

# Verify a cart item
aws dynamodb get-item \
  --table-name mern-ecommerce-cart \
  --key '{"PK":{"S":"USER#user-uuid-123"},"SK":{"S":"CART#prod-456"}}'
```

---

## Project 03 — Real-Time Chat: ElastiCache Redis

```bash
# Create Redis cluster for Socket.io adapter
aws elasticache create-replication-group \
  --replication-group-id mern-chat-redis \
  --description "Redis for Socket.io pub/sub" \
  --num-cache-clusters 2 \
  --cache-node-type cache.t3.micro \
  --engine redis \
  --engine-version "7.0" \
  --security-group-ids $REDIS_SG_ID \
  --subnet-group-name $REDIS_SUBNET_GROUP \
  --at-rest-encryption-enabled \
  --transit-encryption-enabled

# Wait for cluster to be available
aws elasticache wait replication-group-available \
  --replication-group-id mern-chat-redis

# Get Redis endpoint
aws elasticache describe-replication-groups \
  --replication-group-id mern-chat-redis \
  --query "ReplicationGroups[0].NodeGroups[0].PrimaryEndpoint"

# Create DynamoDB table for message history
aws dynamodb create-table \
  --table-name mern-chat-messages \
  --billing-mode PAY_PER_REQUEST \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --time-to-live-specification "Enabled=true, AttributeName=TTL"

# Query messages for a room
aws dynamodb query \
  --table-name mern-chat-messages \
  --key-condition-expression "PK = :pk AND begins_with(SK, :sk)" \
  --expression-attribute-values '{
    ":pk": {"S": "ROOM#general"},
    ":sk": {"S": "MSG#"}
  }' \
  --limit 50 \
  --scan-index-forward false   # newest first
```

---

## Project 04 — File Sharing: S3 Setup

```bash
# Create file sharing bucket with versioning
aws s3api create-bucket --bucket mern-file-sharing
aws s3api put-bucket-versioning --bucket mern-file-sharing \
  --versioning-configuration Status=Enabled
aws s3api put-public-access-block --bucket mern-file-sharing \
  --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

# Lifecycle rule: delete files older than 30 days
aws s3api put-bucket-lifecycle-configuration --bucket mern-file-sharing \
  --lifecycle-configuration '{
    "Rules": [{
      "ID": "expire-files",
      "Status": "Enabled",
      "Filter": {},
      "Expiration": {"Days": 30},
      "NoncurrentVersionExpiration": {"NoncurrentDays": 7}
    }]
  }'

# Create DynamoDB file metadata table with GSI for share token lookup
aws dynamodb create-table \
  --table-name mern-shared-files \
  --billing-mode PAY_PER_REQUEST \
  --attribute-definitions \
    AttributeName=PK,AttributeType=S \
    AttributeName=SK,AttributeType=S \
    AttributeName=shareToken,AttributeType=S \
  --key-schema \
    AttributeName=PK,KeyType=HASH \
    AttributeName=SK,KeyType=RANGE \
  --global-secondary-indexes '[{
    "IndexName": "shareToken-index",
    "KeySchema": [{"AttributeName":"shareToken","KeyType":"HASH"}],
    "Projection": {"ProjectionType":"ALL"}
  }]'
```

---

## Project 05 — Multi-Tenant SaaS: Cognito Setup

```bash
# Create user pool with custom attributes
USER_POOL_ID=$(aws cognito-idp create-user-pool \
  --pool-name mern-saas-users \
  --username-attributes email \
  --auto-verified-attributes email \
  --schema \
    Name=tenant_id,AttributeDataType=String,Mutable=true,Required=false \
    Name=role,AttributeDataType=String,Mutable=true,Required=false \
  --query "UserPool.Id" --output text)

# Create SPA client (no secret)
CLIENT_ID=$(aws cognito-idp create-user-pool-client \
  --user-pool-id $USER_POOL_ID \
  --client-name saas-spa-client \
  --no-generate-secret \
  --explicit-auth-flows ALLOW_USER_SRP_AUTH ALLOW_REFRESH_TOKEN_AUTH \
  --access-token-validity 1 \
  --refresh-token-validity 30 \
  --token-validity-units AccessToken=hours,RefreshToken=days \
  --prevent-user-existence-errors ENABLED \
  --query "UserPoolClient.ClientId" --output text)

echo "User Pool: $USER_POOL_ID"
echo "Client ID: $CLIENT_ID"

# Create a test tenant admin user
aws cognito-idp admin-create-user \
  --user-pool-id $USER_POOL_ID \
  --username admin@acme-corp.com \
  --temporary-password TempPass123! \
  --user-attributes \
    Name=email,Value=admin@acme-corp.com \
    Name=email_verified,Value=true \
    Name="custom:tenant_id",Value="acme-corp-uuid" \
    Name="custom:role",Value=admin
```
