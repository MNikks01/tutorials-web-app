# Module 15 — AWS Services Priority Guide: AWS CLI Quick Reference

## The 20 CLI Commands Every MERN Developer Must Know

```bash
# 1. Check your identity
aws sts get-caller-identity

# 2. List running EC2 instances
aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=running" \
  --query "Reservations[].Instances[].{ID:InstanceId,Type:InstanceType,Name:Tags[?Key=='Name']|[0].Value}" \
  --output table

# 3. SSH via SSM (no open port 22, no key pair needed)
aws ssm start-session --target <instance-id>

# 4. List S3 buckets and their regions
aws s3 ls
aws s3api get-bucket-location --bucket <bucket-name>

# 5. Sync local directory to S3 (deploy frontend)
aws s3 sync dist/ s3://<bucket>/ \
  --delete \
  --cache-control "public, max-age=31536000" \
  --exclude "index.html" \
  --exclude "*.map"
aws s3 cp dist/index.html s3://<bucket>/index.html \
  --cache-control "no-cache, no-store, must-revalidate"

# 6. Invalidate CloudFront cache
aws cloudfront create-invalidation \
  --distribution-id <dist-id> \
  --paths "/*"

# 7. Get a secret value
aws secretsmanager get-secret-value \
  --secret-id <secret-name> \
  --query SecretString \
  --output text | jq .

# 8. List ECS services and their running task counts
aws ecs list-services --cluster <cluster-name> --output text | \
  xargs aws ecs describe-services --cluster <cluster-name> --services \
  --query "services[].{Name:serviceName,Running:runningCount,Desired:desiredCount}" \
  --output table

# 9. Deploy new ECS image (force new deployment)
aws ecs update-service \
  --cluster <cluster> \
  --service <service> \
  --force-new-deployment

# 10. Wait for ECS service to be stable
aws ecs wait services-stable \
  --cluster <cluster> \
  --services <service>

# 11. Tail CloudWatch logs in real time
aws logs tail /ecs/my-app --follow

# 12. Query CloudWatch Logs Insights
aws logs start-query \
  --log-group-name /ecs/my-app \
  --start-time $(date -d '1 hour ago' +%s) \
  --end-time $(date +%s) \
  --query-string 'fields @timestamp, message | filter level = "ERROR" | sort @timestamp desc | limit 20'

# 13. Create a Cognito user
aws cognito-idp admin-create-user \
  --user-pool-id <pool-id> \
  --username user@example.com \
  --temporary-password TempPass123! \
  --user-attributes Name=email,Value=user@example.com Name=email_verified,Value=true

# 14. List RDS instances and their status
aws rds describe-db-instances \
  --query "DBInstances[].{ID:DBInstanceIdentifier,Status:DBInstanceStatus,Class:DBInstanceClass,MultiAZ:MultiAZ}" \
  --output table

# 15. Get RDS endpoint
aws rds describe-db-instances \
  --db-instance-identifier <instance-id> \
  --query "DBInstances[0].Endpoint.Address" \
  --output text

# 16. Describe ALB target health
aws elbv2 describe-target-health \
  --target-group-arn <tg-arn> \
  --query "TargetHealthDescriptions[].{Target:Target.Id,State:TargetHealth.State}"

# 17. List CloudWatch alarms in ALARM state
aws cloudwatch describe-alarms \
  --state-value ALARM \
  --query "MetricAlarms[].{Name:AlarmName,Metric:MetricName,Reason:StateReason}" \
  --output table

# 18. Push Docker image to ECR
IMAGE_TAG=$(git rev-parse --short HEAD)
aws ecr get-login-password | docker login --username AWS --password-stdin $ECR_REPO
docker build -t myapp .
docker tag myapp:latest $ECR_REPO:$IMAGE_TAG
docker push $ECR_REPO:$IMAGE_TAG

# 19. ECS Exec (debug running container)
aws ecs execute-command \
  --cluster <cluster> \
  --task <task-arn> \
  --container <container-name> \
  --interactive \
  --command "/bin/sh"

# 20. Estimate current month's cost by service
aws ce get-cost-and-usage \
  --time-period Start=$(date +%Y-%m-01),End=$(date +%Y-%m-%d) \
  --granularity MONTHLY \
  --metrics BlendedCost \
  --group-by Type=DIMENSION,Key=SERVICE \
  --query "ResultsByTime[0].Groups[?Metrics.BlendedCost.Amount>'1.00'].{Service:Keys[0],Cost:Metrics.BlendedCost.Amount}" \
  --output table
```

---

## CLI Shortcuts for Common Workflows

```bash
# Deploy frontend (React build → S3 → CloudFront invalidation)
deploy_frontend() {
  BUCKET=$1
  DIST_ID=$2
  
  npm run build
  
  # Long-cache for hashed assets
  aws s3 sync dist/assets/ s3://$BUCKET/assets/ \
    --cache-control "public, max-age=31536000, immutable"
  
  # No-cache for HTML (always fresh)
  aws s3 cp dist/index.html s3://$BUCKET/ \
    --cache-control "no-cache"
  
  # Invalidate to clear old index.html from edge caches
  aws cloudfront create-invalidation \
    --distribution-id $DIST_ID \
    --paths "/*" \
    --query "Invalidation.Id" \
    --output text
  
  echo "Frontend deployed!"
}

# Quick rollback (ECS service to previous task definition revision)
rollback_ecs() {
  CLUSTER=$1
  SERVICE=$2
  
  CURRENT_ARN=$(aws ecs describe-services \
    --cluster $CLUSTER --services $SERVICE \
    --query "services[0].taskDefinition" --output text)
  
  CURRENT_REV=$(echo $CURRENT_ARN | grep -oE '[0-9]+$')
  PREV_REV=$((CURRENT_REV - 1))
  PREV_ARN="${CURRENT_ARN%:*}:$PREV_REV"
  
  echo "Rolling back: $CURRENT_ARN → $PREV_ARN"
  
  aws ecs update-service --cluster $CLUSTER --service $SERVICE \
    --task-definition $PREV_ARN
  
  aws ecs wait services-stable --cluster $CLUSTER --services $SERVICE
  echo "Rollback complete"
}
```
