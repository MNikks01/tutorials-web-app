# Module 01: Exercise Solutions

---

## Exercise 3 Solution: Custom IAM Policy

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowBucketListing",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": ["arn:aws:s3:::my-mern-app"],
      "Condition": {
        "StringLike": {
          "s3:prefix": ["profile-images/*", ""]
        }
      }
    },
    {
      "Sid": "AllowProfileImageUpload",
      "Effect": "Allow",
      "Action": ["s3:PutObject"],
      "Resource": ["arn:aws:s3:::my-mern-app/profile-images/*"]
    },
    {
      "Sid": "AllowReadAnyFile",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": ["arn:aws:s3:::my-mern-app/*"]
    }
  ]
}
```

**Note:** No `s3:DeleteObject` anywhere — the upload service cannot delete.

---

## Exercise 4 Solution: S3 Policy for EC2

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowBucketList",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": ["arn:aws:s3:::my-mern-uploads"]
    },
    {
      "Sid": "AllowObjectReadWrite",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
      "Resource": ["arn:aws:s3:::my-mern-uploads/*"]
    }
  ]
}
```

## Exercise 4 Solution: Secrets Manager Policy for EC2

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowAppSecretsRead",
      "Effect": "Allow",
      "Action": [
        "secretsmanager:GetSecretValue",
        "secretsmanager:DescribeSecret"
      ],
      "Resource": [
        "arn:aws:secretsmanager:us-east-1:*:secret:myapp/*"
      ]
    }
  ]
}
```

## Exercise 4 Solution: CloudWatch Logs Policy for EC2

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowCloudWatchLogs",
      "Effect": "Allow",
      "Action": [
        "logs:CreateLogGroup",
        "logs:CreateLogStream",
        "logs:PutLogEvents",
        "logs:DescribeLogGroups",
        "logs:DescribeLogStreams"
      ],
      "Resource": "arn:aws:logs:us-east-1:*:log-group:/myapp/*:*"
    }
  ]
}
```

---

## Exercise 8 Solution: TaskFlow IAM Architecture

```
TaskFlow IAM Structure
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

IAM GROUPS
├── Developers (5 members)
│   Policies:
│   ├── taskflow-s3-readwrite (custom: specific buckets only)
│   └── CloudWatchReadOnlyAccess (AWS managed)
│
├── DevOps (2 members)
│   Policies:
│   ├── AmazonEC2FullAccess
│   ├── AmazonRDSFullAccess
│   └── AmazonECS_FullAccess
│
└── DataAnalysts (1 member)
    Policies:
    └── taskflow-dynamo-readonly (custom: specific tables only)

IAM USERS → GROUPS
├── dev-1@taskflow.io  → Developers
├── dev-2@taskflow.io  → Developers
├── dev-3@taskflow.io  → Developers
├── dev-4@taskflow.io  → Developers
├── dev-5@taskflow.io  → Developers
├── devops-1@taskflow.io → DevOps
├── devops-2@taskflow.io → DevOps
└── analyst@taskflow.io → DataAnalysts

IAM ROLES (for services — no human users)
│
├── EC2-NodeAPI-Role
│   Trust: ec2.amazonaws.com
│   Policies:
│   ├── taskflow-s3-readwrite
│   ├── taskflow-secrets-read (myapp/* in Secrets Manager)
│   └── taskflow-dynamo-readwrite (specific tables)
│
├── Lambda-ImageProcessor-Role
│   Trust: lambda.amazonaws.com
│   Policies:
│   ├── taskflow-s3-images-readwrite (images/ prefix only)
│   └── AWSLambdaBasicExecutionRole
│
└── GitHub-CICD-Role
    Trust: sts:AssumeRoleWithWebIdentity
           (token.actions.githubusercontent.com)
    Condition: repo:taskflow-org/api:ref:refs/heads/main
    Policies:
    ├── taskflow-ecr-push (specific ECR repo)
    ├── taskflow-ecs-deploy (specific cluster/service)
    └── taskflow-s3-frontend-deploy (frontend bucket only)

CUSTOM POLICIES (least privilege)
├── taskflow-s3-readwrite.json
│   Actions: s3:GetObject, s3:PutObject, s3:DeleteObject, s3:ListBucket
│   Resource: arn:aws:s3:::taskflow-*
│
├── taskflow-dynamo-readonly.json
│   Actions: dynamodb:GetItem, dynamodb:Query, dynamodb:Scan
│   Resource: arn:aws:dynamodb:us-east-1:*:table/taskflow-analytics-*
│
├── taskflow-secrets-read.json
│   Actions: secretsmanager:GetSecretValue
│   Resource: arn:aws:secretsmanager:*:*:secret:taskflow/*
│
├── taskflow-ecr-push.json
│   Actions: ecr:GetAuthorizationToken, ecr:BatchCheckLayerAvailability,
│            ecr:PutImage, ecr:InitiateLayerUpload, ecr:UploadLayerPart,
│            ecr:CompleteLayerUpload
│   Resource: arn:aws:ecr:*:*:repository/taskflow-api
│
└── taskflow-ecs-deploy.json
    Actions: ecs:UpdateService, ecs:DescribeServices,
             ecs:RegisterTaskDefinition
    Resource: arn:aws:ecs:*:*:service/taskflow-cluster/taskflow-api

KEY DESIGN DECISIONS:
1. GitHub Actions uses OIDC role (no access keys) — more secure
2. EC2 role cannot push to ECR (not its job)
3. Lambda role only accesses images/ prefix in S3 (not all files)
4. Analyst has read-only and only specific tables
5. No user has direct database access (goes through API)
```

**Common mistakes in this exercise:**
- Giving developers S3 full access instead of specific buckets
- Using AdministratorAccess for CI/CD pipeline
- Forgetting that EC2 needs an instance profile to use the role
- Not scoping DynamoDB access to specific tables
