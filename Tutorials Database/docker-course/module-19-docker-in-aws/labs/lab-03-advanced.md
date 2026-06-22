# Lab 03 (Advanced) — Secrets Manager Integration and ECS Exec Debugging

## Objectives

- Store a secret in AWS Secrets Manager and reference it from a task definition
- Verify the secret is injected without appearing in plaintext task definition
- Use ECS Exec to debug a running Fargate task (Module 17 concepts applied to AWS)

## Prerequisites

- Completed Lab 02 (or have a cluster/service to extend)
- IAM permissions for Secrets Manager and ECS Exec

## Steps

### Step 1: Create a secret in Secrets Manager

```bash
export AWS_REGION=us-east-1
export ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

aws secretsmanager create-secret \
  --name lab19/api-key \
  --secret-string "sk_live_supersecretvalue123" \
  --region $AWS_REGION

SECRET_ARN=$(aws secretsmanager describe-secret --secret-id lab19/api-key \
  --query 'ARN' --output text --region $AWS_REGION)
echo "Secret ARN: $SECRET_ARN"
```

### Step 2: Grant the execution role permission to read the secret

```bash
cat > secrets-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["secretsmanager:GetSecretValue"],
    "Resource": "${SECRET_ARN}"
  }]
}
EOF

aws iam put-role-policy --role-name ecsTaskExecutionRole \
  --policy-name lab19-secrets-access \
  --policy-document file://secrets-policy.json
```

### Step 3: Build an app that reads the secret from env

```bash
mkdir lab19-secrets && cd lab19-secrets
cat > server.js << 'EOF'
const http = require('http');
http.createServer((req, res) => {
  if (req.url === '/health') return res.end('ok\n');
  if (req.url === '/check-secret') {
    const key = process.env.API_KEY || '';
    return res.end(`API_KEY present: ${key.length > 0}, prefix: ${key.slice(0, 7)}\n`);
  }
  res.end('Hello\n');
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

aws ecr create-repository --repository-name lab19-secrets --region $AWS_REGION || true
aws ecr get-login-password --region $AWS_REGION | \
  docker login --username AWS --password-stdin $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com
docker build -t lab19-secrets .
docker tag lab19-secrets:latest $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-secrets:latest
docker push $ACCOUNT_ID.dkr.ecr.$AWS_REGION.amazonaws.com/lab19-secrets:latest
```

### Step 4: Task definition referencing the secret, with ECS Exec enabled

```bash
aws ecs create-cluster --cluster-name lab19-cluster --region $AWS_REGION || true
aws logs create-log-group --log-group-name /ecs/lab19-secrets --region $AWS_REGION || true

cat > task-def.json << EOF
{
  "family": "lab19-secrets",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "256",
  "memory": "512",
  "executionRoleArn": "arn:aws:iam::${ACCOUNT_ID}:role/ecsTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "app",
      "image": "${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com/lab19-secrets:latest",
      "portMappings": [{ "containerPort": 3000, "protocol": "tcp" }],
      "secrets": [
        { "name": "API_KEY", "valueFrom": "${SECRET_ARN}" }
      ],
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": {
          "awslogs-group": "/ecs/lab19-secrets",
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

### Step 5: Run the task with ECS Exec enabled

```bash
SUBNET_ID=$(aws ec2 describe-subnets --filters "Name=default-for-az,Values=true" \
  --query 'Subnets[0].SubnetId' --output text --region $AWS_REGION)
VPC_ID=$(aws ec2 describe-vpcs --filters "Name=isDefault,Values=true" --query 'Vpcs[0].VpcId' --output text --region $AWS_REGION)
SG_ID=$(aws ec2 describe-security-groups --filters "Name=group-name,Values=default" "Name=vpc-id,Values=$VPC_ID" \
  --query 'SecurityGroups[0].GroupId' --output text --region $AWS_REGION)

aws ecs run-task \
  --cluster lab19-cluster \
  --task-definition lab19-secrets \
  --launch-type FARGATE \
  --enable-execute-command \
  --network-configuration "awsvpcConfiguration={subnets=[$SUBNET_ID],securityGroups=[$SG_ID],assignPublicIp=ENABLED}" \
  --region $AWS_REGION

TASK_ARN=$(aws ecs list-tasks --cluster lab19-cluster --region $AWS_REGION --query 'taskArns[0]' --output text)
aws ecs wait tasks-running --cluster lab19-cluster --tasks $TASK_ARN --region $AWS_REGION
```

### Step 6: Verify the secret is NOT in the plaintext task definition

```bash
aws ecs describe-task-definition --task-definition lab19-secrets --region $AWS_REGION \
  --query 'taskDefinition.containerDefinitions[0].secrets'

# Compare: this shows the secret ARN reference, NOT the secret value
```

### Step 7: Use ECS Exec to verify the secret was injected at runtime

```bash
aws ecs execute-command \
  --cluster lab19-cluster \
  --task $TASK_ARN \
  --container app \
  --interactive \
  --command "/bin/sh"

# Inside the shell:
#   wget -qO- http://localhost:3000/check-secret
#   env | grep API_KEY
#   exit
```

### Step 8: Confirm via logs and HTTP

```bash
ENI_ID=$(aws ecs describe-tasks --cluster lab19-cluster --tasks $TASK_ARN --region $AWS_REGION \
  --query 'tasks[0].attachments[0].details[?name==`networkInterfaceId`].value' --output text)
PUBLIC_IP=$(aws ec2 describe-network-interfaces --network-interface-ids $ENI_ID --region $AWS_REGION \
  --query 'NetworkInterfaces[0].Association.PublicIp' --output text)

curl http://$PUBLIC_IP:3000/check-secret
```

## Expected Output

- Step 6: shows `[{"name": "API_KEY", "valueFrom": "arn:aws:secretsmanager:..."}]` — no plaintext value
- Step 7: ECS Exec drops into a shell inside the running Fargate task; `env | grep API_KEY` shows the actual secret value (injected at runtime, not in the task definition)
- Step 8: `/check-secret` returns `API_KEY present: true, prefix: sk_live`

## Verification Checklist

- [ ] Secret created in Secrets Manager, never appears in task definition JSON
- [ ] Execution role granted `secretsmanager:GetSecretValue` for the specific secret ARN (not `*`)
- [ ] ECS Exec successfully opens a shell in the running Fargate task
- [ ] Confirmed secret is present as an env var INSIDE the container at runtime
- [ ] `/check-secret` endpoint confirms the app received the secret correctly

## Troubleshooting

| Problem | Cause | Fix |
|---|---|---|
| `execute-command` fails: "ExecuteCommandAgent not running" | Task started before `--enable-execute-command`, or task role lacks SSM permissions | Ensure `--enable-execute-command` was set on `run-task`; attach `AmazonSSMManagedInstanceCore`-equivalent permissions to task role |
| `API_KEY present: false` | Secret ARN incorrect, or execution role lacks `secretsmanager:GetSecretValue` | Re-check `SECRET_ARN` matches exactly; review `put-role-policy` Resource ARN |
| Task fails to start, `stoppedReason` mentions secrets | Execution role policy not yet propagated (IAM eventual consistency) | Wait 10-30 seconds and retry `run-task` |

## Cleanup

```bash
aws ecs stop-task --cluster lab19-cluster --task $TASK_ARN --region $AWS_REGION
aws ecs delete-cluster --cluster lab19-cluster --region $AWS_REGION
aws ecr delete-repository --repository-name lab19-secrets --force --region $AWS_REGION
aws logs delete-log-group --log-group-name /ecs/lab19-secrets --region $AWS_REGION
aws secretsmanager delete-secret --secret-id lab19/api-key --force-delete-without-recovery --region $AWS_REGION
aws iam delete-role-policy --role-name ecsTaskExecutionRole --policy-name lab19-secrets-access
cd .. && rm -rf lab19-secrets
```

## Reflection

This lab demonstrated the AWS-native equivalents of Module 13/15's secrets and debugging patterns: Secrets Manager replaces Docker secrets files, and ECS Exec replaces `docker exec` for a runtime you don't have SSH access to. These same principles — secrets never in plaintext config, debugging via the platform's tooling rather than direct host access — apply equally to Kubernetes, which Module 20 covers next.
