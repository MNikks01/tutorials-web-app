# Module 13 — Production Architectures: AWS CLI Examples

## Architecture Assessment

```bash
# Inventory your current infrastructure
aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=running" \
  --query "Reservations[].Instances[].{ID:InstanceId,Type:InstanceType,AZ:Placement.AvailabilityZone,Name:Tags[?Key=='Name']|[0].Value}" \
  --output table

# Check which EC2 instances are NOT using IMDSv2
aws ec2 describe-instances \
  --filters "Name=instance-state-name,Values=running" \
  --query "Reservations[].Instances[?MetadataOptions.HttpTokens!='required'].{ID:InstanceId,Name:Tags[?Key=='Name']|[0].Value,HttpTokens:MetadataOptions.HttpTokens}"

# Check public S3 buckets (should be empty in production)
aws s3api list-buckets --query "Buckets[].Name" --output text | \
  xargs -I{} aws s3api get-bucket-acl --bucket {} --query "{Bucket:'{}',Grants:Grants[?Grantee.URI=='http://acs.amazonaws.com/groups/global/AllUsers']}"

# List RDS instances and check public accessibility
aws rds describe-db-instances \
  --query "DBInstances[].{ID:DBInstanceIdentifier,Class:DBInstanceClass,MultiAZ:MultiAZ,PubliclyAccessible:PubliclyAccessible,Engine:Engine}"
```

---

## Architecture 1 — EC2 Single Instance

```bash
# Create security group
SG_ID=$(aws ec2 create-security-group \
  --group-name mern-backend-sg \
  --description "MERN backend security group" \
  --vpc-id $VPC_ID \
  --query GroupId --output text)

aws ec2 authorize-security-group-ingress --group-id $SG_ID \
  --protocol tcp --port 443 --cidr 0.0.0.0/0

aws ec2 authorize-security-group-ingress --group-id $SG_ID \
  --protocol tcp --port 80 --cidr 0.0.0.0/0

# Allocate and associate Elastic IP
EIP=$(aws ec2 allocate-address --domain vpc --query AllocationId --output text)
aws ec2 associate-address --instance-id $INSTANCE_ID --allocation-id $EIP

# Create Route 53 A record pointing to EIP
IP=$(aws ec2 describe-addresses --allocation-ids $EIP --query "Addresses[0].PublicIp" --output text)
HOSTED_ZONE_ID=$(aws route53 list-hosted-zones-by-name \
  --dns-name example.com --query "HostedZones[0].Id" --output text | cut -d'/' -f3)

aws route53 change-resource-record-sets --hosted-zone-id $HOSTED_ZONE_ID \
  --change-batch "{\"Changes\":[{\"Action\":\"UPSERT\",\"ResourceRecordSet\":{\"Name\":\"api.example.com\",\"Type\":\"A\",\"TTL\":300,\"ResourceRecords\":[{\"Value\":\"$IP\"}]}}]}"
```

---

## Architecture 2 — ECS Fargate Deployment

```bash
# Full ECS deploy pipeline (used in CI/CD)

# 1. Get current task definition
TASK_DEF=$(aws ecs describe-task-definition \
  --task-definition mern-backend \
  --query "taskDefinition" --output json)

# 2. Update image in task definition
NEW_TASK_DEF=$(echo $TASK_DEF | \
  python3 -c "
import sys, json
td = json.load(sys.stdin)
td['containerDefinitions'][0]['image'] = '$ECR_REPO:$IMAGE_TAG'
# Remove fields not accepted by register-task-definition
for key in ['taskDefinitionArn','revision','status','requiresAttributes','registeredAt','registeredBy','compatibilities']:
    td.pop(key, None)
print(json.dumps(td))
")

# 3. Register new revision
NEW_REVISION=$(echo $NEW_TASK_DEF | \
  aws ecs register-task-definition --cli-input-json file:///dev/stdin \
  --query "taskDefinition.revision" --output text)

echo "Registered task definition revision: $NEW_REVISION"

# 4. Update service
aws ecs update-service \
  --cluster mern-cluster \
  --service mern-backend \
  --task-definition "mern-backend:$NEW_REVISION" \
  --force-new-deployment

# 5. Wait for stability
aws ecs wait services-stable \
  --cluster mern-cluster \
  --services mern-backend

echo "Deployment complete"

# 6. Verify running task count
aws ecs describe-services \
  --cluster mern-cluster \
  --services mern-backend \
  --query "services[0].{Running:runningCount,Pending:pendingCount,Desired:desiredCount}"
```

---

## Rolling Back ECS Service

```bash
# Get previous task definition revision
CURRENT=$(aws ecs describe-services \
  --cluster mern-cluster --services mern-backend \
  --query "services[0].taskDefinition" --output text)

echo "Current: $CURRENT"

# Previous revision = current - 1
PREV_REV=$(($(echo $CURRENT | grep -oE '[0-9]+$') - 1))
PREV_DEF=$(echo $CURRENT | sed "s/:[0-9]*$/:$PREV_REV/")

echo "Rolling back to: $PREV_DEF"

aws ecs update-service \
  --cluster mern-cluster \
  --service mern-backend \
  --task-definition $PREV_DEF

aws ecs wait services-stable --cluster mern-cluster --services mern-backend
echo "Rollback complete"
```

---

## Multi-Region Failover (Route 53)

```bash
# Create primary health check
PRIMARY_HC=$(aws route53 create-health-check \
  --caller-reference "primary-$(date +%s)" \
  --health-check-config "{
    \"Type\": \"HTTPS\",
    \"FullyQualifiedDomainName\": \"api.example.com\",
    \"Port\": 443,
    \"ResourcePath\": \"/api/health\",
    \"RequestInterval\": 30,
    \"FailureThreshold\": 3
  }" \
  --query "HealthCheck.Id" --output text)

# Create PRIMARY record (us-east-1 ALB)
aws route53 change-resource-record-sets --hosted-zone-id $HZ_ID \
  --change-batch "{
    \"Changes\": [{
      \"Action\": \"UPSERT\",
      \"ResourceRecordSet\": {
        \"Name\": \"api.example.com\",
        \"Type\": \"A\",
        \"SetIdentifier\": \"primary\",
        \"Failover\": \"PRIMARY\",
        \"HealthCheckId\": \"$PRIMARY_HC\",
        \"AliasTarget\": {
          \"HostedZoneId\": \"$US_ALB_ZONE_ID\",
          \"DNSName\": \"$US_ALB_DNS\",
          \"EvaluateTargetHealth\": true
        }
      }
    }]
  }"

# Create SECONDARY record (us-west-2 ALB)
aws route53 change-resource-record-sets --hosted-zone-id $HZ_ID \
  --change-batch "{
    \"Changes\": [{
      \"Action\": \"UPSERT\",
      \"ResourceRecordSet\": {
        \"Name\": \"api.example.com\",
        \"Type\": \"A\",
        \"SetIdentifier\": \"secondary\",
        \"Failover\": \"SECONDARY\",
        \"AliasTarget\": {
          \"HostedZoneId\": \"$EU_ALB_ZONE_ID\",
          \"DNSName\": \"$EU_ALB_DNS\",
          \"EvaluateTargetHealth\": true
        }
      }
    }]
  }"
```

---

## Checking Architecture Health

```bash
# ALB target health
aws elbv2 describe-target-health \
  --target-group-arn $TARGET_GROUP_ARN \
  --query "TargetHealthDescriptions[].{Target:Target.Id,State:TargetHealth.State,Reason:TargetHealth.Reason}"

# Recent ECS task failures
aws ecs list-tasks --cluster mern-cluster --desired-status STOPPED \
  --query "taskArns" --output text | \
  xargs aws ecs describe-tasks --cluster mern-cluster --tasks \
  --query "tasks[?stopCode!='TaskStoppedByUser'].{Task:taskArn,StopCode:stopCode,StoppedReason:stoppedReason}"

# RDS failover test (triggers Multi-AZ switchover)
aws rds reboot-db-instance \
  --db-instance-identifier mern-db \
  --force-failover

# Watch until available again
aws rds wait db-instance-available --db-instance-identifier mern-db
echo "RDS back online after failover test"
```
