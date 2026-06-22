# Module 11: DevOps & CI/CD — Solutions

## Exercise 1 Solution: OIDC Setup

```bash
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

# Create OIDC provider
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1

# Create role (update ORG and REPO)
cat > trust.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::${ACCOUNT}:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
      },
      "StringLike": {
        "token.actions.githubusercontent.com:sub": "repo:YOUR_ORG/YOUR_REPO:*"
      }
    }
  }]
}
EOF

aws iam create-role \
  --role-name github-actions-deploy \
  --assume-role-policy-document file://trust.json

aws iam attach-role-policy \
  --role-name github-actions-deploy \
  --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPowerUser
```

Minimal workflow to verify:
```yaml
name: Verify OIDC
on: [push]
permissions:
  id-token: write
  contents: read
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: aws-actions/configure-aws-credentials@v4
        with:
          role-to-assume: arn:aws:iam::${{ secrets.AWS_ACCOUNT_ID }}:role/github-actions-deploy
          aws-region: us-east-1
      - run: aws sts get-caller-identity
```

## Exercise 6 Solution: Rollback Script

```bash
#!/bin/bash
# scripts/rollback.sh
set -e

CLUSTER="${CLUSTER:-mern-production}"
SERVICE="${SERVICE:-mern-api}"
REGION="${AWS_DEFAULT_REGION:-us-east-1}"

# Get current task definition
CURRENT_ARN=$(aws ecs describe-services \
  --cluster $CLUSTER --services $SERVICE \
  --query 'services[0].taskDefinition' --output text)
echo "Current: $CURRENT_ARN"

# Determine target revision
if [ -n "$1" ]; then
  FAMILY=$(echo $CURRENT_ARN | sed 's/.*task-definition\///' | cut -d':' -f1)
  ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
  TARGET="arn:aws:ecs:${REGION}:${ACCOUNT}:task-definition/${FAMILY}:$1"
else
  # Previous revision = current revision - 1
  CURRENT_REV=$(echo $CURRENT_ARN | cut -d':' -f-1 --complement | tr -d ':')
  FAMILY=$(echo $CURRENT_ARN | sed 's/.*task-definition\///' | cut -d':' -f1)
  PREV_REV=$(( $(echo $CURRENT_ARN | awk -F: '{print $NF}') - 1 ))
  ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
  TARGET="arn:aws:ecs:${REGION}:${ACCOUNT}:task-definition/${FAMILY}:${PREV_REV}"
fi

echo "Rolling back to: $TARGET"
read -p "Confirm rollback? (y/N): " confirm
[[ $confirm =~ ^[yY]$ ]] || { echo "Cancelled"; exit 0; }

aws ecs update-service \
  --cluster $CLUSTER \
  --service $SERVICE \
  --task-definition $TARGET

echo "Waiting for rollback to stabilize..."
aws ecs wait services-stable --cluster $CLUSTER --services $SERVICE
echo "✓ Rollback complete"
```

## Common CI/CD Troubleshooting

**"Error: Not authorized to assume role"**
- Verify the OIDC provider thumbprint is correct (re-run `list-open-id-connect-providers`)
- Verify the `sub` condition matches your repo: `repo:ORG/REPO:*`
- Check the workflow has `permissions: id-token: write`

**"Error: Image does not exist in ECR"**
- Ensure `amazon-ecr-login` step runs before the build
- Check the region in the registry URL matches `aws-region`

**"ECS service not stable after 10 minutes"**
- Check ECS service events: `aws ecs describe-services --cluster X --services Y --query 'services[0].events[:5]'`
- Common cause: health check fails → ECS keeps replacing tasks → see `common-mistakes.md`

**Pipeline works locally but fails in CI**
- Check `npm ci` vs `npm install` — CI should always use `npm ci`
- Check Node.js version matches production (`node:20` in Dockerfile vs `node-version: 20` in workflow)
