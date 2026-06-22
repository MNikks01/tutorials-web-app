# Module 01: AWS CLI Examples

## Setup

```bash
# Install AWS CLI v2 (macOS)
curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o "AWSCLIV2.pkg"
sudo installer -pkg AWSCLIV2.pkg -target /

# Verify
aws --version
# aws-cli/2.x.x Python/3.x.x...

# Configure with your IAM user credentials
aws configure
# AWS Access Key ID: YOUR_ACCESS_KEY
# AWS Secret Access Key: YOUR_SECRET_KEY
# Default region name: us-east-1
# Default output format: json

# Or configure a named profile (recommended for multiple accounts)
aws configure --profile mern-learning
aws sts get-caller-identity --profile mern-learning
```

---

## IAM: Users

```bash
# List all IAM users
aws iam list-users

# List users with specific output format
aws iam list-users --output table

# Get details for a specific user
aws iam get-user --user-name nikhil-admin

# Create a new IAM user
aws iam create-user --user-name developer-john

# Create console login profile (set password)
aws iam create-login-profile \
  --user-name developer-john \
  --password "TempPass123!" \
  --password-reset-required

# Create programmatic access keys for a user
aws iam create-access-key --user-name developer-john

# List access keys for a user
aws iam list-access-keys --user-name developer-john

# Delete access key
aws iam delete-access-key \
  --user-name developer-john \
  --access-key-id AKIAIOSFODNN7EXAMPLE

# Delete a user (must remove access keys and group memberships first)
aws iam delete-login-profile --user-name developer-john
aws iam delete-access-key --user-name developer-john --access-key-id AKID...
aws iam delete-user --user-name developer-john
```

---

## IAM: Groups

```bash
# List all groups
aws iam list-groups

# Create a group
aws iam create-group --group-name Developers

# Add user to group
aws iam add-user-to-group \
  --user-name developer-john \
  --group-name Developers

# List users in a group
aws iam get-group --group-name Developers

# Remove user from group
aws iam remove-user-from-group \
  --user-name developer-john \
  --group-name Developers

# List groups a user belongs to
aws iam list-groups-for-user --user-name developer-john

# Attach a managed policy to a group
aws iam attach-group-policy \
  --group-name Developers \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess

# List policies attached to a group
aws iam list-attached-group-policies --group-name Developers

# Detach policy from group
aws iam detach-group-policy \
  --group-name Developers \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess
```

---

## IAM: Policies

```bash
# List all managed policies (AWS + your own)
aws iam list-policies --scope All

# List only your custom policies
aws iam list-policies --scope Local

# Create a custom policy from a JSON file
aws iam create-policy \
  --policy-name S3UploadsReadWrite \
  --policy-document file://s3-uploads-policy.json

# The policy JSON file (s3-uploads-policy.json):
cat > s3-uploads-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::myapp-uploads",
        "arn:aws:s3:::myapp-uploads/*"
      ]
    }
  ]
}
EOF

# Get policy details
aws iam get-policy \
  --policy-arn arn:aws:iam::123456789012:policy/S3UploadsReadWrite

# Get the actual policy document (version)
aws iam get-policy-version \
  --policy-arn arn:aws:iam::123456789012:policy/S3UploadsReadWrite \
  --version-id v1

# Attach policy to a user
aws iam attach-user-policy \
  --user-name developer-john \
  --policy-arn arn:aws:iam::123456789012:policy/S3UploadsReadWrite

# Attach policy to a role
aws iam attach-role-policy \
  --role-name EC2-NodeAPI-Role \
  --policy-arn arn:aws:iam::123456789012:policy/S3UploadsReadWrite

# Delete a policy (must detach from everything first)
aws iam delete-policy \
  --policy-arn arn:aws:iam::123456789012:policy/S3UploadsReadWrite
```

---

## IAM: Roles

```bash
# Create trust policy file (who can assume this role)
cat > ec2-trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "ec2.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Create a role
aws iam create-role \
  --role-name EC2-NodeAPI-Role \
  --assume-role-policy-document file://ec2-trust-policy.json \
  --description "Role for Node.js API on EC2"

# Attach permissions policy to role
aws iam attach-role-policy \
  --role-name EC2-NodeAPI-Role \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess

# Create instance profile (needed to attach role to EC2)
aws iam create-instance-profile \
  --instance-profile-name EC2-NodeAPI-Profile

# Add role to instance profile
aws iam add-role-to-instance-profile \
  --instance-profile-name EC2-NodeAPI-Profile \
  --role-name EC2-NodeAPI-Role

# List roles
aws iam list-roles

# Get role details
aws iam get-role --role-name EC2-NodeAPI-Role

# List policies attached to role
aws iam list-attached-role-policies --role-name EC2-NodeAPI-Role

# Delete role (must detach all policies first)
aws iam detach-role-policy \
  --role-name EC2-NodeAPI-Role \
  --policy-arn arn:aws:iam::aws:policy/AmazonS3ReadOnlyAccess
aws iam remove-role-from-instance-profile \
  --instance-profile-name EC2-NodeAPI-Profile \
  --role-name EC2-NodeAPI-Role
aws iam delete-instance-profile --instance-profile-name EC2-NodeAPI-Profile
aws iam delete-role --role-name EC2-NodeAPI-Role
```

---

## IAM: Simulate Permissions

```bash
# Check if a user can perform an action
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::123456789012:user/developer-john \
  --action-names s3:GetObject \
  --resource-arns arn:aws:s3:::myapp-uploads/test.jpg

# Output:
# {
#   "EvaluationResults": [{
#     "EvalActionName": "s3:GetObject",
#     "EvalDecision": "allowed"  ← or "explicitDeny" or "implicitDeny"
#   }]
# }

# Simulate multiple actions at once
aws iam simulate-principal-policy \
  --policy-source-arn arn:aws:iam::123456789012:role/EC2-NodeAPI-Role \
  --action-names s3:PutObject s3:DeleteObject dynamodb:GetItem \
  --resource-arns arn:aws:s3:::myapp-uploads/*
```

---

## Billing & Cost Management

```bash
# Get current month's cost by service
aws ce get-cost-and-usage \
  --time-period Start=2025-01-01,End=2025-01-31 \
  --granularity MONTHLY \
  --metrics "BlendedCost" \
  --group-by Type=DIMENSION,Key=SERVICE

# Get cost forecast for next 30 days
aws ce get-cost-forecast \
  --time-period Start=2025-01-15,End=2025-02-15 \
  --metric BLENDED_COST \
  --granularity MONTHLY

# List all your budgets
aws budgets describe-budgets --account-id $(aws sts get-caller-identity --query Account --output text)

# Create a cost budget
aws budgets create-budget \
  --account-id $(aws sts get-caller-identity --query Account --output text) \
  --budget '{
    "BudgetName": "MERN-Learning-Budget",
    "BudgetLimit": {
      "Amount": "20",
      "Unit": "USD"
    },
    "TimeUnit": "MONTHLY",
    "BudgetType": "COST"
  }' \
  --notifications-with-subscribers '[
    {
      "Notification": {
        "NotificationType": "ACTUAL",
        "ComparisonOperator": "GREATER_THAN",
        "Threshold": 80,
        "ThresholdType": "PERCENTAGE"
      },
      "Subscribers": [
        {
          "SubscriptionType": "EMAIL",
          "Address": "your-email@example.com"
        }
      ]
    }
  ]'
```

---

## AWS Organizations & Account Info

```bash
# Get your account ID
aws sts get-caller-identity --query Account --output text

# Get full caller identity
aws sts get-caller-identity

# List all available regions
aws ec2 describe-regions --output table

# List services available in a region
aws ssm get-parameters-by-path \
  --path "/aws/service/global-infrastructure/regions/us-east-1/services" \
  --output text

# Get your account aliases
aws iam list-account-aliases
```

---

## Useful Shortcuts & Tips

```bash
# Set default output format to table for readability
export AWS_DEFAULT_OUTPUT=table

# Use --query to filter output (JMESPath)
# Get just user names
aws iam list-users --query 'Users[*].UserName' --output text

# Get users created after a date
aws iam list-users --query 'Users[?CreateDate>=`2025-01-01`].UserName'

# Use --profile for multiple accounts
aws iam list-users --profile production
aws iam list-users --profile staging

# Check what region you're configured for
aws configure get region

# Switch region for a single command
aws ec2 describe-instances --region eu-west-1

# Enable CLI pager (for long output)
export AWS_PAGER="less -R"

# Disable pager (recommended for scripts)
export AWS_PAGER=""
```

---

## Quick Reference: Common ARN Formats

```bash
# IAM User
arn:aws:iam::ACCOUNT_ID:user/USERNAME

# IAM Role
arn:aws:iam::ACCOUNT_ID:role/ROLE_NAME

# IAM Policy
arn:aws:iam::ACCOUNT_ID:policy/POLICY_NAME

# AWS Managed Policy (no account ID)
arn:aws:iam::aws:policy/AdministratorAccess

# S3 Bucket
arn:aws:s3:::BUCKET_NAME

# S3 Object
arn:aws:s3:::BUCKET_NAME/path/to/file.jpg

# EC2 Instance
arn:aws:ec2:REGION:ACCOUNT_ID:instance/INSTANCE_ID

# Lambda Function
arn:aws:lambda:REGION:ACCOUNT_ID:function:FUNCTION_NAME

# Get your account ID (use in scripts)
ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)
echo "My ARN prefix: arn:aws:iam::${ACCOUNT_ID}:"
```
