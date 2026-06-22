#!/bin/bash
# rollback.sh — Roll back ECS service to a previous task definition revision
# Usage: ./rollback.sh [revision_number]
#        ./rollback.sh        → rolls back to previous revision (current - 1)
#        ./rollback.sh 42     → rolls back to revision 42

set -e

CLUSTER="${CLUSTER:-mern-production}"
SERVICE="${SERVICE:-mern-api}"
REGION="${AWS_DEFAULT_REGION:-us-east-1}"

echo "======================================"
echo "ECS Rollback Script"
echo "Cluster: $CLUSTER"
echo "Service: $SERVICE"
echo "Region:  $REGION"
echo "======================================"
echo ""

# Get current task definition
CURRENT_ARN=$(aws ecs describe-services \
  --cluster "$CLUSTER" \
  --services "$SERVICE" \
  --region "$REGION" \
  --query 'services[0].taskDefinition' \
  --output text)

if [ -z "$CURRENT_ARN" ]; then
  echo "ERROR: Could not find service '$SERVICE' in cluster '$CLUSTER'"
  exit 1
fi

echo "Current task definition: $CURRENT_ARN"
CURRENT_REVISION=$(echo "$CURRENT_ARN" | awk -F: '{print $NF}')
FAMILY=$(echo "$CURRENT_ARN" | sed 's/.*task-definition\///' | cut -d: -f1)
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)

# Determine target revision
if [ -n "$1" ]; then
  TARGET_REVISION="$1"
  echo "Requested revision: $TARGET_REVISION"
else
  TARGET_REVISION=$(( CURRENT_REVISION - 1 ))
  echo "No revision specified — rolling back to previous (revision $TARGET_REVISION)"
fi

if [ "$TARGET_REVISION" -le 0 ]; then
  echo "ERROR: Cannot roll back to revision $TARGET_REVISION"
  exit 1
fi

TARGET_ARN="arn:aws:ecs:${REGION}:${ACCOUNT}:task-definition/${FAMILY}:${TARGET_REVISION}"

# Verify the target revision exists
if ! aws ecs describe-task-definition \
     --task-definition "$TARGET_ARN" \
     --region "$REGION" &>/dev/null; then
  echo "ERROR: Task definition $TARGET_ARN does not exist"
  echo "Available revisions:"
  aws ecs list-task-definitions \
    --family-prefix "$FAMILY" \
    --sort DESC \
    --query 'taskDefinitionArns[:10]' \
    --output text \
    --region "$REGION"
  exit 1
fi

echo ""
echo "Target task definition: $TARGET_ARN"
echo ""
echo "WARNING: This will replace all running tasks with revision $TARGET_REVISION"
read -rp "Confirm rollback? (y/N): " confirm

if [[ ! "$confirm" =~ ^[yY]$ ]]; then
  echo "Rollback cancelled"
  exit 0
fi

echo ""
echo "Initiating rollback..."
aws ecs update-service \
  --cluster "$CLUSTER" \
  --service "$SERVICE" \
  --task-definition "$TARGET_ARN" \
  --region "$REGION" \
  --output text \
  --query 'service.taskDefinition' > /dev/null

echo "Waiting for service to stabilize (this may take 2-5 minutes)..."
aws ecs wait services-stable \
  --cluster "$CLUSTER" \
  --services "$SERVICE" \
  --region "$REGION"

echo ""
echo "✓ Rollback complete"
echo "  From: revision $CURRENT_REVISION"
echo "  To:   revision $TARGET_REVISION"
echo ""

# Final verification
RUNNING=$(aws ecs describe-services \
  --cluster "$CLUSTER" \
  --services "$SERVICE" \
  --region "$REGION" \
  --query 'services[0].{running: runningCount, desired: desiredCount}' \
  --output text)
echo "Running tasks: $RUNNING"
