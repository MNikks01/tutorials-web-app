# Lab 01 (Beginner) — Push to ECR and Run a Single Fargate Task

## Objectives

- Push an image to ECR (recap from Module 10)
- Run it as a standalone ECS Fargate task (no service, no load balancer)
- View its logs in CloudWatch

## Prerequisites

- AWS CLI configured with appropriate permissions (ECS, ECR, IAM, CloudWatch Logs, EC2/VPC read access)
- An existing VPC with at least one public subnet (default VPC works)
- Docker installed

## Steps

### Step 1: Build a simple image

```bash
mkdir lab19-ecs && cd lab19-ecs
cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  res.end('Hello from ECS Fargate\n');
}).listen(3000);
console.log('listening on 3000');
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
EXPOSE 3000
USER node
CMD ["node", "server.js"]
EOF

docker build -t lab19-app .
```

### Step 2: Push to ECR (Module 10 recap)

```bash
export AWS_REGION=us-east-1
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

aws ecr create-repository --repository-name lab19-app --region $AWS_REGION || true

aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

docker tag lab19-app:latest $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-app:latest
docker push $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-app:latest
```

### Step 3: Create the ECS cluster and IAM execution role

```bash
aws ecs create-cluster --cluster-name lab19-cluster --region $AWS_REGION

# Create execution role (if it doesn't already exist in your account)
cat > trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "ecs-tasks.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
EOF

aws iam create-role --role-name ecsTaskExecutionRole \
  --assume-role-policy-document file://trust-policy.json || true

aws iam attach-role-policy --role-name ecsTaskExecutionRole \
  --policy-arn arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy || true
```

### Step 4: Create the CloudWatch log group

```bash
aws logs create-log-group --log-group-name /ecs/lab19-app --region $AWS_REGION || true
```

### Step 5: Register the task definition

```bash
cat > task-def.json << EOF
{
  "family": "lab19-app",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT_ID}:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "app",
      "image": "${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/lab19-app:latest",
      "portMappings": [{ "containerPort": 3000, "protocol": "tcp" }],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/lab19-app",
          "awslogs-region": "${AWS_REGION}",
          "awslogs-stream-prefix": "app"
        }
      }
    }
  ]
}
EOF

aws ecs register-task-definition --cli-input-json file://task-def.json --region $AWS_REGION
```

### Step 6: Find a subnet and security group, then run the task

```bash
# Get default VPC's first subnet and default security group
SUBNET_ID=$(aws ec2 describe-subnets --filters "Name=default-for-az,Values=true" \
  --query 'Subnets[0].SubnetId' --output text --region $AWS_REGION)
SG_ID=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=default" \
  --query 'SecurityGroups[0].GroupId' --output text --region $AWS_REGION)

aws ecs run-task \
  --cluster lab19-cluster \
  --task-definition lab19-app \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ID],securityGroups=[$SG_ID],assignPublicIp=ENABLED}" \
  --region $AWS_REGION
```

### Step 7: Check task status and view logs

```bash
# Get the task ARN
TASK_ARN=$(aws ecs list-tasks --cluster lab19-cluster --region $AWS_REGION --query 'taskArns[0]' --output text)

# Wait and check status
sleep 30
aws ecs describe-tasks --cluster lab19-cluster --tasks $TASK_ARN --region $AWS_REGION \
  --query 'tasks[0].{status:lastStatus,health:healthStatus}'

# View logs
aws logs tail /ecs/lab19-app --region $AWS_REGION --follow
```

### Step 8: Get the task's public IP and test it

```bash
ENI_ID=$(aws ecs describe-tasks --cluster lab19-cluster --tasks $TASK_ARN --region $AWS_REGION \
  --query 'tasks[0].attachments[0].details[?name==`networkInterfaceId`].value' --output text)

PUBLIC_IP=$(aws ec2 describe-network-interfaces --network-interface-ids $ENI_ID --region $AWS_REGION \
  --query 'NetworkInterfaces[0].Association.PublicIp' --output text)

echo "Task public IP: $PUBLIC_IP"
curl http://$PUBLIC_IP:3000
```

> Note: the default security group may not allow inbound on port 3000 — you may need to add an inbound rule, or just rely on the CloudWatch logs (Step 7) to confirm the app started successfully.

## Expected Output

- Step 6: `run-task` returns a task with `lastStatus: PROVISIONING`
- Step 7: status transitions to `RUNNING`; logs show `listening on 3000`
- Step 8: `curl` returns "Hello from ECS Fargate" (if security group allows)

## Verification Checklist

- [ ] Image pushed to ECR successfully
- [ ] Task definition registered (visible in ECS console)
- [ ] Task reaches `RUNNING` status
- [ ] CloudWatch log group `/ecs/lab19-app` shows the application's startup log
- [ ] (If security group allows) `curl` to the task's public IP returns the expected response

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| Task status `STOPPED` immediately | Image pull failure (check `executionRoleArn` permissions) or app crash | `aws ecs describe-tasks ... --query 'tasks[0].stoppedReason'` |
| No logs in CloudWatch | Log group doesn't exist, or `awslogs-group` mismatch | Confirm Step 4 ran successfully; check exact group name matches task definition |
| `curl` times out | Security group doesn't allow inbound 3000, or `assignPublicIp=DISABLED` | Add inbound rule for port 3000 to the security group, or rely on logs for verification |
| `iam create-role` fails with "already exists" | Role created in a previous run | Harmless — the `|| true` handles this; role already usable |

## Cleanup

```bash
aws ecs stop-task --cluster lab19-cluster --task $TASK_ARN --region $AWS_REGION
aws ecs delete-cluster --cluster lab19-cluster --region $AWS_REGION
aws ecr delete-repository --repository-name lab19-app --force --region $AWS_REGION
aws logs delete-log-group --log-group-name /ecs/lab19-app --region $AWS_REGION
cd .. && rm -rf lab19-ecs
```
