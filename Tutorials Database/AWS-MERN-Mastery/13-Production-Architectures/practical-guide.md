# Module 13 — Production Architectures: Practical Guide

## Choosing the Right Architecture

Use this decision tree:

```
Monthly budget?
├── < $100    → Architecture 1 (EC2 single instance)
├── $100–400  → Architecture 2 or 3 (HA EC2 or ECS)
└── $400+     → Architecture 3–5 (ECS / Multi-region / SaaS)

Uptime requirement?
├── 99%   (87h downtime/year) → Single instance is fine
├── 99.9% (8.7h/year)         → Multi-AZ ALB + RDS Multi-AZ required
└── 99.99% (52min/year)       → Multi-region with Route 53 failover

Team size?
├── 1–3 engineers → EC2 or ECS; avoid too much infrastructure complexity
└── 5+ engineers  → ECS + Terraform remote state + separate staging environment
```

---

## Architecture 1: Deploying to a Single EC2 Instance

### Step 1: Launch EC2

```bash
# Get latest Amazon Linux 2023 AMI
AMI_ID=$(aws ec2 describe-images \
  --owners amazon \
  --filters "Name=name,Values=al2023-ami-*-x86_64" \
  --query "sort_by(Images, &CreationDate)[-1].ImageId" \
  --output text)

# Launch instance
aws ec2 run-instances \
  --image-id $AMI_ID \
  --instance-type t3.small \
  --iam-instance-profile Name=mern-backend-profile \
  --metadata-options HttpTokens=required,HttpEndpoint=enabled \
  --tag-specifications 'ResourceType=instance,Tags=[{Key=Name,Value=mern-backend}]'
```

### Step 2: Install Node.js and PM2

```bash
# SSH in (or use SSM Session Manager — preferred)
aws ssm start-session --target <instance-id>

# Inside instance:
sudo dnf update -y
sudo dnf install -y nodejs npm git
sudo npm install -g pm2

# Clone app
git clone https://github.com/YOUR_ORG/YOUR_REPO /app
cd /app && npm ci --omit=dev

# Start with PM2
pm2 start ecosystem.config.cjs
pm2 startup && pm2 save
```

### Step 3: Configure Nginx Reverse Proxy

```bash
sudo dnf install -y nginx

sudo tee /etc/nginx/conf.d/app.conf > /dev/null << 'EOF'
server {
    listen 80;
    server_name _;

    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        root /var/www/html;
        try_files $uri $uri/ /index.html;
    }
}
EOF

sudo systemctl enable --now nginx
```

---

## Architecture 2: ECS Fargate (Recommended for Production)

### Step 1: Create ECS Cluster

```bash
aws ecs create-cluster \
  --cluster-name mern-cluster \
  --configuration executeCommandConfiguration="{logging=OVERRIDE,logConfiguration={cloudWatchLogGroupName=/ecs/mern/exec}}" \
  --capacity-providers FARGATE FARGATE_SPOT \
  --default-capacity-provider-strategy '[{"capacityProvider":"FARGATE","weight":1,"base":1},{"capacityProvider":"FARGATE_SPOT","weight":4}]'
```

### Step 2: Build and Push Docker Image

```bash
# Authenticate to ECR
aws ecr get-login-password --region us-east-1 | \
  docker login --username AWS --password-stdin $AWS_ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com

# Build
docker build -t mern-backend .

# Tag with git SHA (never :latest in production)
IMAGE_TAG=$(git rev-parse --short HEAD)
docker tag mern-backend:latest $ECR_REPO:$IMAGE_TAG

# Push
docker push $ECR_REPO:$IMAGE_TAG
```

### Step 3: Register Task Definition

```bash
aws ecs register-task-definition \
  --family mern-backend \
  --requires-compatibilities FARGATE \
  --network-mode awsvpc \
  --cpu 512 \
  --memory 1024 \
  --execution-role-arn arn:aws:iam::ACCOUNT:role/mern-task-execution-role \
  --task-role-arn arn:aws:iam::ACCOUNT:role/mern-task-role \
  --container-definitions "[
    {
      \"name\": \"mern-backend\",
      \"image\": \"$ECR_REPO:$IMAGE_TAG\",
      \"portMappings\": [{\"containerPort\": 5000}],
      \"environment\": [{\"name\": \"NODE_ENV\", \"value\": \"production\"}],
      \"secrets\": [{\"name\": \"SECRET_NAME\", \"valueFrom\": \"arn:aws:secretsmanager:...\"}],
      \"logConfiguration\": {
        \"logDriver\": \"awslogs\",
        \"options\": {
          \"awslogs-group\": \"/ecs/mern-backend\",
          \"awslogs-region\": \"us-east-1\",
          \"awslogs-stream-prefix\": \"ecs\"
        }
      },
      \"healthCheck\": {
        \"command\": [\"CMD-SHELL\", \"curl -f http://localhost:5000/api/health || exit 1\"],
        \"interval\": 30, \"timeout\": 5, \"retries\": 3, \"startPeriod\": 60
      }
    }
  ]"
```

### Step 4: Create ECS Service

```bash
aws ecs create-service \
  --cluster mern-cluster \
  --service-name mern-backend \
  --task-definition mern-backend \
  --desired-count 2 \
  --load-balancers "targetGroupArn=$TARGET_GROUP_ARN,containerName=mern-backend,containerPort=5000" \
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_1,$SUBNET_2],securityGroups=[$APP_SG],assignPublicIp=DISABLED}" \
  --deployment-configuration "minimumHealthyPercent=100,maximumPercent=200,deploymentCircuitBreaker={enable=true,rollback=true}" \
  --enable-execute-command
```

---

## Architecture 3: Multi-Tenant SaaS — Setting Up Row-Level Security

### PostgreSQL RLS Setup

```sql
-- Connect to RDS as superuser
-- 1. Create application user with limited privileges
CREATE USER app_user WITH PASSWORD 'SECURE_PASSWORD';
GRANT CONNECT ON DATABASE mydb TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;

-- 2. Create tenants table
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  plan TEXT DEFAULT 'starter',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Create tenant-scoped table
CREATE TABLE resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  title TEXT NOT NULL,
  created_by TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Enable RLS
ALTER TABLE resources ENABLE ROW LEVEL SECURITY;

-- 5. Create isolation policy
CREATE POLICY tenant_isolation ON resources
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);

-- 6. Verify: app_user can only see rows matching session variable
SET app.current_tenant_id = 'tenant-uuid-here';
SELECT * FROM resources;   -- Only returns rows for that tenant
```

---

## Zero-Downtime Deployment Checklist

Before every production deploy:

1. **Health check endpoint returns 200** — `curl https://api.example.com/api/health`
2. **ECS circuit breaker enabled** — auto-rollback on deploy failure
3. **Minimum healthy percent = 100%** — new tasks start before old ones stop
4. **DB migration is backward-compatible** — new code must work with old schema
5. **Secrets are pre-staged** — don't update secrets at same time as code
6. **CloudFront cache invalidated after frontend deploy** — `aws cloudfront create-invalidation --paths "/*"`

---

## Production Readiness Checklist

- [ ] All secrets in Secrets Manager (not in env files, not in source)
- [ ] IMDSv2 enforced on all EC2 instances
- [ ] All S3 buckets block public access
- [ ] All RDS instances have `publicly_accessible = false`
- [ ] CloudWatch alarms → SNS → email/Slack
- [ ] Log retention set (not `0` / never expire)
- [ ] Deletion protection on RDS and ECS
- [ ] `prevent_destroy` in Terraform for stateful resources
- [ ] Health checks configured on ALB target groups
- [ ] HTTPS only — HTTP redirects to HTTPS
- [ ] CORS origin list is specific (not `*`)
