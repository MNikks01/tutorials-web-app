# Module 11: DevOps & CI/CD — AWS CLI Examples

## CodeBuild

```bash
# Create CodeBuild project
aws codebuild create-project \
  --name mern-api-build \
  --source type=GITHUB,location=https://github.com/YOUR_ORG/YOUR_REPO \
  --artifacts type=NO_ARTIFACTS \
  --environment \
    type=LINUX_CONTAINER,\
    computeType=BUILD_GENERAL1_SMALL,\
    image=aws/codebuild/standard:7.0,\
    privilegedMode=true \
  --service-role arn:aws:iam::ACCOUNT:role/codebuild-role

# Start a build manually
aws codebuild start-build --project-name mern-api-build

# Get build status
BUILD_ID=$(aws codebuild list-builds-for-project \
  --project-name mern-api-build \
  --query 'ids[0]' --output text)

aws codebuild batch-get-builds --ids $BUILD_ID \
  --query 'builds[0].{status: buildStatus, phase: currentPhase}'

# Get build logs
aws codebuild batch-get-builds --ids $BUILD_ID \
  --query 'builds[0].logs.{group: groupName, stream: streamName}'
```

## CodePipeline

```bash
# Create pipeline (from JSON file)
aws codepipeline create-pipeline --pipeline file://pipeline.json

# Get pipeline state
aws codepipeline get-pipeline-state --name mern-deploy-pipeline

# Get pipeline execution details
EXEC_ID=$(aws codepipeline list-pipeline-executions \
  --pipeline-name mern-deploy-pipeline \
  --query 'pipelineExecutionSummaries[0].pipelineExecutionId' --output text)

aws codepipeline get-pipeline-execution \
  --pipeline-name mern-deploy-pipeline \
  --pipeline-execution-id $EXEC_ID

# Manually trigger pipeline
aws codepipeline start-pipeline-execution --name mern-deploy-pipeline

# Retry failed stage
aws codepipeline retry-stage-execution \
  --pipeline-name mern-deploy-pipeline \
  --stage-name Deploy \
  --pipeline-execution-id $EXEC_ID \
  --retry-mode FAILED_ACTIONS
```

## IAM OIDC for GitHub Actions

```bash
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REGION=us-east-1

# Create OIDC provider
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com \
  --thumbprint-list 6938fd4d98bab03faadb97b34396831e3780aea1

# Verify it was created
aws iam list-open-id-connect-providers

# Create role (replace YOUR_ORG/YOUR_REPO)
cat > trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {
      "Federated": "arn:aws:iam::ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com"
    },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com"
      },
      "StringLike": {
        "token.actions.githubusercontent.com:sub": "repo:YOUR_ORG/YOUR_REPO:ref:refs/heads/main"
      }
    }
  }]
}
EOF

# Replace placeholder
sed -i "s/ACCOUNT_ID/$ACCOUNT/" trust-policy.json

aws iam create-role \
  --role-name github-actions-deploy \
  --assume-role-policy-document file://trust-policy.json

# Attach policies
aws iam attach-role-policy \
  --role-name github-actions-deploy \
  --policy-arn arn:aws:iam::aws:policy/AmazonEC2ContainerRegistryPowerUser

aws iam put-role-policy \
  --role-name github-actions-deploy \
  --policy-name ecs-deploy \
  --policy-document '{
    "Version": "2012-10-17",
    "Statement": [{
      "Effect": "Allow",
      "Action": [
        "ecs:UpdateService",
        "ecs:DescribeServices",
        "ecs:RegisterTaskDefinition",
        "ecs:DescribeTaskDefinition",
        "iam:PassRole",
        "s3:PutObject",
        "s3:GetObject"
      ],
      "Resource": "*"
    }]
  }'

echo "Role ARN: arn:aws:iam::${ACCOUNT}:role/github-actions-deploy"
```

## Deployment Verification

```bash
# Wait for ECS deployment to stabilize
aws ecs wait services-stable \
  --cluster mern-production \
  --services mern-api \
  --cli-read-timeout 300

# Check current task definition revision
aws ecs describe-services \
  --cluster mern-production \
  --services mern-api \
  --query 'services[0].taskDefinition'

# Verify health check passes
ALB_URL=$(aws elbv2 describe-load-balancers \
  --query 'LoadBalancers[?contains(LoadBalancerName, `mern`)].DNSName' \
  --output text)

curl -f https://$ALB_URL/api/health
```

## Rollback

```bash
# List all revisions for a task family
aws ecs list-task-definitions \
  --family-prefix mern-api \
  --sort DESC \
  --query 'taskDefinitionArns[:5]'

# Rollback to specific revision
PREVIOUS_REVISION="arn:aws:ecs:us-east-1:ACCOUNT:task-definition/mern-api:42"

aws ecs update-service \
  --cluster mern-production \
  --service mern-api \
  --task-definition $PREVIOUS_REVISION

aws ecs wait services-stable --cluster mern-production --services mern-api
echo "Rollback complete"
```
