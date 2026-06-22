# Lab 02 (Intermediate) — ECS Service with Application Load Balancer

## Objectives

- Create an ECS service (not just a one-off task) with desired count > 1
- Attach an Application Load Balancer
- Verify rolling deployments work

## Prerequisites

- Completed Lab 01 (ECR repo, cluster, execution role, log group exist or recreate them)
- A VPC with at least 2 subnets in different AZs (required for ALB)

## Steps

### Step 1: Reuse the image from Lab 01, or rebuild

```bash
mkdir lab19-service && cd lab19-service
cat > server.js << 'EOF'
const http = require('http');
const VERSION = process.env.VERSION || 'v1';
http.createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  res.end(`Hello from ${VERSION}\n`);
}).listen(3000);
console.log('listening on 3000, version', VERSION);
EOF

cat > Dockerfile << 'EOF'
FROM node:18-alpine
WORKDIR /app
COPY server.js .
EXPOSE 3000
USER node
HEALTHCHECK --interval=10s --timeout=3s CMD wget -qO- http://localhost:3000/health || exit 1
CMD ["node", "server.js"]
EOF

export AWS_REGION=us-east-1
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

aws ecr create-repository --repository-name lab19-service --region $AWS_REGION || true
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com

docker build -t lab19-service:v1 --build-arg VERSION=v1 .
docker tag lab19-service:v1 $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-service:v1
docker push $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-service:v1
```

### Step 2: Create cluster, log group, execution role (if not from Lab 01)

```bash
aws ecs create-cluster --cluster-name lab19-cluster --region $AWS_REGION || true
aws logs create-log-group --log-group-name /ecs/lab19-service --region $AWS_REGION || true
```

### Step 3: Get networking info and create the ALB

```bash
# Get 2+ subnets across AZs
SUBNET_IDS=$(aws ec2 describe-subnets --query 'Subnets[0:2].SubnetId' --output text --region $AWS_REGION | tr '\t' ',')
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=isDefault,Values=true" --query 'Vpcs[0].VpcId' --output text --region $AWS_REGION)
SG_ID=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=default" "Name=vpc-id,Values=$VPC_ID" \
  --query 'SecurityGroups[0].GroupId' --output text --region $AWS_REGION)

# Allow inbound 80 and 3000 on the security group
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 80 --cidr 0.0.0.0/0 --region $AWS_REGION || true
aws ec2 authorize-security-group-ingress --group-id $SG_ID --protocol tcp --port 3000 --cidr 0.0.0.0/0 --region $AWS_REGION || true

# Create ALB
ALB_ARN=$(aws elbv2 create-load-balancer --name lab19-alb \
  --subnets $(echo $SUBNET_IDS | tr ',' ' ') \
  --security-groups $SG_ID \
  --region $AWS_REGION --query 'LoadBalancers[0].LoadBalancerArn' --output text)

# Create target group
TG_ARN=$(aws elbv2 create-target-group --name lab19-tg \
  --protocol HTTP --port 3000 --vpc-id $VPC_ID --target-type ip \
  --health-check-path /health \
  --region $AWS_REGION --query 'TargetGroups[0].TargetGroupArn' --output text)

# Create listener
aws elbv2 create-listener --load-balancer-arn $ALB_ARN \
  --protocol HTTP --port 80 \
  --default-actions Type=forward,TargetGroupArn=$TG_ARN \
  --region $AWS_REGION
```

### Step 4: Register task definition

```bash
cat > task-def.json << EOF
{
  "family": "lab19-service",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT_ID}:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "app",
      "image": "${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/lab19-service:v1",
      "portMappings": [{ "containerPort": 3000, "protocol": "tcp" }],
      "environment": [{ "name": "VERSION", "value": "v1" }],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/lab19-service",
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

### Step 5: Create the service with desired count 2

```bash
aws ecs create-service \
  --cluster lab19-cluster \
  --service-name lab19-service \
  --task-definition lab19-service \
  --desired-count 2 \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[$(echo $SUBNET_IDS)],securityGroups=[$SG_ID],assignPublicIp=ENABLED}" \
  --load-balancers "targetGroupArn=$TG_ARN,containerName=app,containerPort=3000" \
  --region $AWS_REGION
```

### Step 6: Wait for tasks to become healthy and test via ALB

```bash
echo "Waiting for service to stabilize (this can take 1-2 minutes)..."
aws ecs wait services-stable --cluster lab19-cluster --services lab19-service --region $AWS_REGION

ALB_DNS=$(aws elbv2 describe-load-balancers --load-balancer-arns $ALB_ARN \
  --query 'LoadBalancers[0].DNSName' --output text --region $AWS_REGION)

echo "ALB DNS: $ALB_DNS"
for i in 1 2 3 4 5; do curl -s http://$ALB_DNS/; done
```

### Step 7: Deploy v2 — rolling update

```bash
sed -i "s/VERSION || 'v1'/VERSION || 'v2'/" server.js
docker build -t lab19-service:v2 .
docker tag lab19-service:v2 $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-service:v2
docker push $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-service:v2

# Update task definition with v2 image and VERSION env
sed -i 's/lab19-service:v1/lab19-service:v2/; s/"value": "v1"/"value": "v2"/' task-def.json
aws ecs register-task-definition --cli-input-json file://task-def.json --region $AWS_REGION

aws ecs update-service --cluster lab19-cluster --service lab19-service \
  --task-definition lab19-service --force-new-deployment --region $AWS_REGION

echo "Watching rolling deployment..."
aws ecs wait services-stable --cluster lab19-cluster --services lab19-service --region $AWS_REGION
for i in 1 2 3 4 5; do curl -s http://$ALB_DNS/; done
```

## Expected Output

- Step 6: ALB returns "Hello from v1" (possibly mixed if tasks haven't all started)
- Step 7: after rolling deployment completes, ALB consistently returns "Hello from v2"

## Verification Checklist

- [ ] ECS service shows `runningCount: 2`, `desiredCount: 2`
- [ ] ALB target group shows both targets `healthy`
- [ ] curl via ALB DNS returns the app's response
- [ ] After v2 deployment, all responses show "v2" (old tasks drained)
- [ ] No downtime observed during the rolling deployment (curl in a loop during deployment shows continuous 200s)

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `services-stable` wait times out | Tasks failing health checks | Check `aws ecs describe-services` for `events`, and CloudWatch logs for the container |
| ALB target group shows `unhealthy` | Health check path/port mismatch, or security group blocks ALB->task traffic | Confirm `/health` endpoint exists and security group allows port 3000 from the ALB's security group |
| `create-load-balancer` fails: subnets in same AZ | ALB requires subnets in 2+ distinct AZs | Use `aws ec2 describe-subnets` to find subnets in different `AvailabilityZone` values |

## Cleanup

```bash
aws ecs update-service --cluster lab19-cluster --service lab19-service --desired-count 0 --region $AWS_REGION
aws ecs delete-service --cluster lab19-cluster --service lab19-service --region $AWS_REGION
aws elbv2 delete-listener --listener-arn $(aws elbv2 describe-listeners --load-balancer-arn $ALB_ARN --query 'Listeners[0].ListenerArn' --output text --region $AWS_REGION) --region $AWS_REGION
aws elbv2 delete-load-balancer --load-balancer-arn $ALB_ARN --region $AWS_REGION
sleep 20
aws elbv2 delete-target-group --target-group-arn $TG_ARN --region $AWS_REGION
aws ecs delete-cluster --cluster lab19-cluster --region $AWS_REGION
aws ecr delete-repository --repository-name lab19-service --force --region $AWS_REGION
aws logs delete-log-group --log-group-name /ecs/lab19-service --region $AWS_REGION
cd .. && rm -rf lab19-service
```
