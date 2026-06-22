# Lab 03 (Advanced) — Push to AWS ECR with IAM Authentication

## Objectives

- Create an ECR repository
- Authenticate Docker to ECR using IAM credentials
- Push and pull an image, and inspect ECR's image scan results

## Prerequisites

- AWS CLI configured (`aws configure`) with an IAM user/role that has ECR permissions
- AWS account ID (`aws sts get-caller-identity`)

## Steps

### Step 1: Identify your account and region

```bash
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
REGION=us-east-1
echo "Account: $ACCOUNT_ID, Region: $REGION"
```

### Step 2: Create an ECR repository

```bash
aws ecr create-repository \
  --repository-name docker-course/myapp \
  --region $REGION \
  --image-scanning-configuration scanOnPush=true
```

### Step 3: Authenticate Docker to ECR

```bash
aws ecr get-login-password --region $REGION | \
  docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com
```

### Step 4: Build, tag, and push

```bash
mkdir ecr-lab && cd ecr-lab
cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
RUN echo "console.log('Hello from ECR')" > index.js
CMD ["node", "index.js"]
EOF

docker build -t myapp:1.0 .
docker tag myapp:1.0 $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/docker-course/myapp:1.0
docker push $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/docker-course/myapp:1.0
```

### Step 5: View scan results

```bash
aws ecr describe-image-scan-findings \
  --repository-name docker-course/myapp \
  --image-id imageTag=1.0 \
  --region $REGION
```

(Scanning may take a minute after push — retry if results aren't ready.)

### Step 6: Pull from a "clean" environment

```bash
docker rmi myapp:1.0 $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/docker-course/myapp:1.0
docker pull $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/docker-course/myapp:1.0
docker run --rm $ACCOUNT_ID.dkr.ecr.$REGION.amazonaws.com/docker-course/myapp:1.0
```

### Step 7: Set up a lifecycle policy

```bash
cat > lifecycle-policy.json << 'EOF'
{
  "rules": [
    {
      "rulePriority": 1,
      "description": "Expire untagged images older than 1 day",
      "selection": {
        "tagStatus": "untagged",
        "countType": "sinceImagePushed",
        "countUnit": "days",
        "countNumber": 1
      },
      "action": { "type": "expire" }
    },
    {
      "rulePriority": 2,
      "description": "Keep only last 10 tagged images",
      "selection": {
        "tagStatus": "tagged",
        "tagPrefixList": ["1."],
        "countType": "imageCountMoreThan",
        "countNumber": 10
      },
      "action": { "type": "expire" }
    }
  ]
}
EOF

aws ecr put-lifecycle-policy \
  --repository-name docker-course/myapp \
  --region $REGION \
  --lifecycle-policy-text file://lifecycle-policy.json
```

## Expected Output

- Step 4: push completes successfully
- Step 5: returns scan findings (vulnerability counts by severity)
- Step 6: image pulls and runs identically
- Step 7: lifecycle policy applied successfully

## Verification Checklist

- [ ] Repository visible in ECR console/`aws ecr describe-repositories`
- [ ] Image pushed and scan results retrieved
- [ ] Image successfully pulled after local removal
- [ ] Lifecycle policy applied

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `no basic auth credentials` | ECR login token expired (12-hour validity) or not run | Re-run Step 3 |
| `AccessDenied` on `create-repository` | IAM user/role lacks `ecr:CreateRepository` | Attach `AmazonEC2ContainerRegistryFullAccess` (or scoped equivalent) for this lab |
| Scan findings empty | Scan still in progress | Wait ~1 minute, retry `describe-image-scan-findings` |

## Cleanup

```bash
aws ecr delete-repository --repository-name docker-course/myapp --region $REGION --force
cd .. && rm -rf ecr-lab
```

## Why This Matters

This is the exact pattern your CI/CD pipeline (Module 18) and AWS deployment (Module 19) will use: authenticate via IAM (no static credentials), push immutable-tagged images, scan for vulnerabilities, and let lifecycle policies manage storage costs automatically.
