# Module 01: Exercises

Complete all exercises before moving to Module 02.
Estimated time: 2-3 hours

---

## Exercise 1: Account Setup & Security (Beginner)

**Objective:** Secure your AWS account following production best practices.

**Tasks:**
1. Enable MFA on the root account
2. Create an IAM user for yourself (not root)
3. Enable MFA on your IAM user
4. Create access keys for the CLI
5. Run `aws sts get-caller-identity` and confirm your user ARN

**Success criteria:**
```bash
aws sts get-caller-identity
# Should return YOUR IAM user ARN, NOT root
# "Arn": "arn:aws:iam::123456789012:user/YOUR-USERNAME"
# NOT: "arn:aws:iam::123456789012:root"
```

**Expected output:**
```json
{
    "UserId": "AIDBCDEFGHIJ...",
    "Account": "123456789012",
    "Arn": "arn:aws:iam::123456789012:user/nikhil-admin"
}
```

---

## Exercise 2: IAM Groups & Users (Beginner)

**Objective:** Create a team structure with proper group-based permissions.

**Scenario:** You're setting up AWS for a 3-person startup:
- Alice (alice@company.com) — Full-stack developer
- Bob (bob@company.com) — Backend developer
- Carol (carol@company.com) — DevOps engineer

**Tasks using AWS CLI:**

```bash
# 1. Create three groups
aws iam create-group --group-name Developers
aws iam create-group --group-name DevOps
aws iam create-group --group-name ReadOnly

# 2. Create three users
aws iam create-user --user-name alice
aws iam create-user --user-name bob
aws iam create-user --user-name carol

# 3. Add users to appropriate groups
# (fill in the correct group for each user)
aws iam add-user-to-group --user-name alice --group-name ___________
aws iam add-user-to-group --user-name bob --group-name ___________
aws iam add-user-to-group --user-name carol --group-name ___________

# 4. Attach policies to groups
# Developers should have: CloudWatchReadOnlyAccess
# DevOps should have: AdministratorAccess (for learning — restrict in production)
# ReadOnly should have: ReadOnlyAccess
```

**Verification:**
```bash
# List all groups and verify memberships
aws iam get-group --group-name Developers
aws iam get-group --group-name DevOps
aws iam list-groups-for-user --user-name alice
```

---

## Exercise 3: Write a Custom IAM Policy (Intermediate)

**Objective:** Create a least-privilege policy for a Node.js upload service.

**Scenario:** Your Node.js API needs to:
- Upload user profile images to `s3://my-mern-app/profile-images/`
- Download any file from `s3://my-mern-app/`
- NOT delete files (delete handled by a separate admin service)
- NOT access any other S3 bucket

**Tasks:**
1. Write the JSON policy (without looking at the solution)
2. Create it via AWS CLI
3. Simulate it with the IAM Policy Simulator

**Your policy should be saved as `upload-service-policy.json`:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    // Write your statements here
    // Think about: Effect, Action, Resource
    // Remember: separate statement for bucket-level vs object-level
  ]
}
```

**Create via CLI:**
```bash
aws iam create-policy \
  --policy-name NodeUploadServicePolicy \
  --policy-document file://upload-service-policy.json
```

**Test with simulator:**
```bash
# Test: Can it upload? (Should be: allowed)
aws iam simulate-custom-policy \
  --policy-input-list file://upload-service-policy.json \
  --action-names s3:PutObject \
  --resource-arns "arn:aws:s3:::my-mern-app/profile-images/user123.jpg"

# Test: Can it delete? (Should be: implicitDeny)
aws iam simulate-custom-policy \
  --policy-input-list file://upload-service-policy.json \
  --action-names s3:DeleteObject \
  --resource-arns "arn:aws:s3:::my-mern-app/profile-images/user123.jpg"

# Test: Can it access another bucket? (Should be: implicitDeny)
aws iam simulate-custom-policy \
  --policy-input-list file://upload-service-policy.json \
  --action-names s3:GetObject \
  --resource-arns "arn:aws:s3:::another-bucket/secret.pdf"
```

---

## Exercise 4: Create an IAM Role for EC2 (Intermediate)

**Objective:** Create a production-ready IAM role for a Node.js EC2 server.

**Scenario:** Your EC2 instance running a Node.js API needs to:
- Read/write files in the `my-mern-uploads` S3 bucket
- Retrieve secrets from Secrets Manager (path: `myapp/*`)
- Write logs to CloudWatch Logs

**Tasks:**

```bash
# 1. Create trust policy file
cat > ec2-trust-policy.json << 'EOF'
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": {"Service": "ec2.amazonaws.com"},
    "Action": "sts:AssumeRole"
  }]
}
EOF

# 2. Create the role
aws iam create-role \
  --role-name MyApp-EC2-NodeAPI-Role \
  --assume-role-policy-document file://ec2-trust-policy.json

# 3. Write and attach an S3 policy (from Exercise 3 knowledge)
# Create: myapp-s3-policy.json with appropriate permissions

# 4. Write and attach a Secrets Manager policy
# Create: myapp-secrets-policy.json
# Allowed actions: secretsmanager:GetSecretValue, secretsmanager:DescribeSecret
# Resource: arn:aws:secretsmanager:us-east-1:*:secret:myapp/*

# 5. Write and attach a CloudWatch Logs policy
# Create: myapp-cloudwatch-policy.json

# 6. Create instance profile and attach role
aws iam create-instance-profile --instance-profile-name MyApp-EC2-Profile
aws iam add-role-to-instance-profile \
  --instance-profile-name MyApp-EC2-Profile \
  --role-name MyApp-EC2-NodeAPI-Role
```

**Verification:**
```bash
aws iam get-role --role-name MyApp-EC2-NodeAPI-Role
aws iam list-attached-role-policies --role-name MyApp-EC2-NodeAPI-Role
# Should show 3 policies attached
```

---

## Exercise 5: Billing Setup (Beginner)

**Objective:** Set up complete billing visibility.

**Tasks:**
1. Create a monthly budget of $30 with email alerts at 80% and 100%
2. Enable Cost Explorer (just navigate to it to activate)
3. Create a CloudWatch billing alarm for $25
4. Create a cost tag called `Project` with value `mern-learning`
5. Activate the tag in Cost Allocation Tags

**Billing alarm via CLI:**
```bash
# Note: billing metrics are only in us-east-1
aws cloudwatch put-metric-alarm \
  --region us-east-1 \
  --alarm-name "MERNLearningBillingAlarm" \
  --alarm-description "Alert when bill exceeds $25" \
  --metric-name EstimatedCharges \
  --namespace AWS/Billing \
  --statistic Maximum \
  --period 86400 \
  --evaluation-periods 1 \
  --threshold 25 \
  --comparison-operator GreaterThanOrEqualToThreshold \
  --dimensions Name=Currency,Value=USD \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:billing-alerts \
  --treat-missing-data notBreaching
```

---

## Exercise 6: Security Audit (Intermediate)

**Objective:** Audit your IAM configuration.

**Run this audit script and fix any issues:**
```bash
#!/bin/bash
echo "===== IAM Security Audit ====="

# Check 1: Root account access keys (should be empty)
echo "Root Access Keys (should be none):"
aws iam get-account-summary \
  --query 'SummaryMap.AccountAccessKeysPresent'
# Expected: 0

# Check 2: MFA on root (should be 1)
echo "Root MFA (should be 1):"
aws iam get-account-summary \
  --query 'SummaryMap.AccountMFAEnabled'

# Check 3: Users without MFA
echo "Users without MFA:"
for user in $(aws iam list-users --query 'Users[*].UserName' --output text); do
  mfa=$(aws iam list-mfa-devices --user-name $user --query 'MFADevices' --output text)
  if [ -z "$mfa" ]; then
    echo "  ⚠️  $user has NO MFA"
  fi
done

# Check 4: Users with old access keys (>90 days)
echo "Users with old access keys:"
aws iam generate-credential-report
sleep 5
aws iam get-credential-report --query 'Content' --output text | \
  base64 --decode | \
  awk -F',' 'NR>1 && $9!="N/A" {print $1, $9}'
```

**Fix all warnings before proceeding.**

---

## Exercise 7: Terraform Setup (Advanced)

**Objective:** Recreate Exercise 2 and 4 using Terraform.

**Tasks:**
1. Set up the Terraform directory structure from `terraform-examples.md`
2. Write `main.tf`, `variables.tf`, `iam.tf`
3. Create the groups (Developers, DevOps, ReadOnly)
4. Create the EC2 role with proper policies
5. Apply and verify

```bash
cd 01-AWS-Foundations/terraform
terraform init
terraform plan    # Review what will be created
terraform apply   # Apply
terraform output  # See outputs
```

**Cleanup:**
```bash
terraform destroy  # Remove all resources when done
```

---

## Exercise 8: Final Challenge — Architect an IAM Structure (Advanced)

**Scenario:** You're the first engineer at a MERN startup called "TaskFlow" (a project management SaaS).

Design the IAM structure for:
- 5 developers (all need S3 read/write, CloudWatch read)
- 2 DevOps engineers (need EC2, RDS, ECS full access)
- 1 data analyst (read-only access to specific DynamoDB tables)
- 1 CI/CD pipeline (GitHub Actions) (needs ECS deploy, ECR push, S3 deploy)
- Production Node.js API on EC2 (needs S3, Secrets Manager, DynamoDB)
- Lambda function for image processing (needs S3 read/write, CloudWatch)

**Deliverable:** Draw the architecture (text diagram) showing:
- Groups and their policies
- Roles and their trust relationships
- Which users belong to which groups
- What each role can do

Compare your design with the solution in `solutions.md`.

---

## Completion Checklist

- [ ] Exercise 1: Account secured, MFA on root and IAM user
- [ ] Exercise 2: Groups and users created via CLI
- [ ] Exercise 3: Custom least-privilege policy created and tested
- [ ] Exercise 4: EC2 IAM role with 3 attached policies created
- [ ] Exercise 5: Billing alerts configured
- [ ] Exercise 6: Security audit run and issues fixed
- [ ] Exercise 7: Terraform reproduces the IAM setup
- [ ] Exercise 8: IAM architecture designed for TaskFlow

**When all checked, you're ready for Module 02: EC2 & Backend Deployment.**
