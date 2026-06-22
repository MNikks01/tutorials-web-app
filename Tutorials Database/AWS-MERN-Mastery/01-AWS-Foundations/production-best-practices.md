# Module 01: Production Best Practices — AWS Foundations

## 1. Account Structure

### For Solo Developers / Small Projects
```
One AWS Account with strict IAM separation:
- Root account (locked away)
- Admin IAM user (for console access)
- Service-specific IAM roles (for apps)
- Separate IAM users per team member
```

### For Startups / Growing Teams
```
AWS Organizations with separate accounts:
├── Management Account (billing only)
├── Development Account
├── Staging Account
└── Production Account

Why separate accounts:
- Dev mistakes can't affect production
- Cost tracking per environment
- Different permission models per env
- Regulatory compliance isolation
```

```bash
# Set up AWS Organizations
aws organizations create-organization --feature-set ALL

# Create separate accounts
aws organizations create-account \
  --email dev@company.com \
  --account-name "MyApp-Development"

aws organizations create-account \
  --email prod@company.com \
  --account-name "MyApp-Production"
```

---

## 2. IAM Best Practices Checklist

### For Every AWS Account
- [ ] Root account: MFA enabled
- [ ] Root account: No access keys created
- [ ] Root account: Not used for daily work
- [ ] Admin IAM user: MFA enabled
- [ ] CloudTrail: Enabled in ALL regions
- [ ] Config: Enabled (tracks resource configuration changes)
- [ ] Budget alert: Set before doing anything else
- [ ] Cost Anomaly Detection: Enabled

### For IAM Users
- [ ] One IAM user per human
- [ ] MFA enabled for all users with console access
- [ ] Access keys rotated every 90 days
- [ ] Unused access keys deactivated
- [ ] Unused IAM users deactivated

### For IAM Policies
- [ ] Least privilege — only necessary permissions
- [ ] Resources scoped to specific ARNs (not `*` where avoidable)
- [ ] No inline policies — use managed policies
- [ ] Regular policy review (quarterly)
- [ ] Use IAM Access Analyzer to find overly permissive policies

### For IAM Roles
- [ ] All AWS services use Roles (not access keys)
- [ ] Trust policies scoped tightly (not `"Principal": "*"`)
- [ ] Session duration appropriate for the use case

---

## 3. Credential Management

### Local Development
```bash
# Use named profiles, not default credentials
aws configure --profile myapp-dev
aws configure --profile myapp-prod

# Use profiles in CLI
aws s3 ls --profile myapp-dev

# Use profiles in code (for local dev only)
# In production, use IAM roles
```

```javascript
// For local development only
const { S3Client } = require('@aws-sdk/client-s3');
const { fromIni } = require('@aws-sdk/credential-providers');

const s3 = new S3Client({
  region: 'us-east-1',
  // In production on EC2/Lambda: remove credentials block entirely
  // SDK automatically uses IAM Role
  ...(process.env.NODE_ENV === 'development' && {
    credentials: fromIni({ profile: 'myapp-dev' })
  })
});
```

### Git Security
```bash
# Create .gitignore entries FIRST, before any code
cat >> .gitignore << 'EOF'
# AWS credentials
.env
.env.*
!.env.example
*.pem
*.key
.aws/
terraform.tfvars
*.tfstate
*.tfstate.backup
.terraform/
EOF

# Install git-secrets to prevent accidental commits
git secrets --install
git secrets --register-aws
```

### Secrets in Production
```
NEVER in production:
❌ .env files on EC2 instances
❌ Environment variables with raw secrets in ECS task definitions
❌ Secrets in Dockerfile
❌ Secrets in source code
❌ Secrets in CloudFormation/Terraform state files

ALWAYS in production:
✅ AWS Secrets Manager (covered in Module 07)
✅ AWS Parameter Store (for non-sensitive config)
✅ IAM Roles provide temporary credentials (no secrets needed)
```

---

## 4. Logging & Auditing

### CloudTrail — Enable Immediately
```bash
# Create S3 bucket for CloudTrail logs
aws s3 mb s3://my-cloudtrail-logs-$(aws sts get-caller-identity --query Account --output text)

# Create trail covering all regions
aws cloudtrail create-trail \
  --name my-account-trail \
  --s3-bucket-name my-cloudtrail-logs-ACCOUNT_ID \
  --include-global-service-events \
  --is-multi-region-trail \
  --enable-log-file-validation  # Detect log tampering

aws cloudtrail start-logging --name my-account-trail
```

**What CloudTrail captures:**
- Who created/deleted/modified any resource
- Failed authentication attempts
- IAM policy changes
- Security group changes
- S3 bucket permission changes

### AWS Config — Enable for Compliance
```bash
# AWS Config tracks configuration history
aws configservice put-configuration-recorder \
  --configuration-recorder name=default,roleARN=arn:aws:iam::ACCOUNT_ID:role/AWSConfigRole

# Enable rules for security:
# - MFA on root account
# - IAM access keys rotated within 90 days
# - S3 buckets not publicly accessible
# - Security groups not allowing 0.0.0.0/0 on port 22
```

---

## 5. Security Hardening

### Enforce MFA via Policy
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyWithoutMFA",
      "Effect": "Deny",
      "NotAction": [
        "iam:CreateVirtualMFADevice",
        "iam:EnableMFADevice",
        "iam:GetUser",
        "iam:ListMFADevices",
        "iam:ListVirtualMFADevices",
        "iam:ResyncMFADevice",
        "sts:GetSessionToken"
      ],
      "Resource": "*",
      "Condition": {
        "BoolIfExists": {
          "aws:MultiFactorAuthPresent": "false"
        }
      }
    }
  ]
}
```

Attach this policy to the `Developers` group — it forces MFA for all API calls.

### IAM Access Analyzer
```bash
# Find policies that grant access to external entities
aws accessanalyzer create-analyzer \
  --analyzer-name my-account-analyzer \
  --type ACCOUNT

# List findings (overly permissive resources)
aws accessanalyzer list-findings \
  --analyzer-arn arn:aws:access-analyzer:us-east-1:ACCOUNT_ID:analyzer/my-account-analyzer
```

### GuardDuty — Enable for Threat Detection
```bash
# Enable GuardDuty (free for 30 days)
aws guardduty create-detector \
  --enable \
  --finding-publishing-frequency SIX_HOURS

# GuardDuty detects:
# - Unusual API calls (from Tor exit nodes)
# - Compromised EC2 instances mining crypto
# - Unauthorized access attempts
# - Credential theft attempts
```

---

## 6. Tagging Strategy for Production

```hcl
# Enforce via AWS Config Rule or SCP
# Required tags for all resources:

locals {
  required_tags = {
    Environment = "production"   # production | staging | development
    Project     = "my-saas-app"  # Project/product name
    Service     = "api"          # api | frontend | database | cdn | auth
    Owner       = "team-backend" # Team or individual owner
    CostCenter  = "engineering"  # For billing/chargeback
    ManagedBy   = "terraform"    # terraform | console | cloudformation
  }
}
```

---

## 7. Network Security Baseline

```
Even before Module 08 (VPC deep dive), remember:

1. NEVER open port 22 (SSH) to 0.0.0.0/0
   → Use AWS Systems Manager Session Manager instead
   → Or restrict to your static IP only

2. NEVER open port 3306/5432/27017 to 0.0.0.0/0
   → Database ports should only be accessible from your app servers

3. Use Security Groups as firewalls
   → Layer them: ALB → EC2 → RDS
   → ALB accepts internet traffic
   → EC2 only accepts from ALB security group
   → RDS only accepts from EC2 security group

4. Enable VPC Flow Logs
   → Audit all network traffic
   → Detect unusual patterns
```

---

## 8. Incident Response Plan

**If you suspect a security breach:**

```bash
# Step 1: Immediately revoke compromised credentials
aws iam delete-access-key \
  --user-name compromised-user \
  --access-key-id AKIA...

# Step 2: Disable the user (don't delete — preserve audit trail)
aws iam update-user --user-name compromised-user
aws iam update-login-profile \
  --user-name compromised-user \
  --no-password-reset-required
# Actually — disable access:
aws iam attach-user-policy \
  --user-name compromised-user \
  --policy-arn arn:aws:iam::aws:policy/AWSDenyAll

# Step 3: Check CloudTrail for unauthorized activity
aws cloudtrail lookup-events \
  --lookup-attributes AttributeKey=Username,AttributeValue=compromised-user \
  --start-time 2025-01-01T00:00:00Z

# Step 4: Check for unexpected resources
aws ec2 describe-instances --output table
aws s3 ls
aws iam list-users

# Step 5: Contact AWS Support if large unauthorized charges
# AWS sometimes waives unauthorized charges if reported promptly
```

---

## 9. Production Readiness Checklist for Module 01

Before moving to production with any AWS setup:

**Identity & Access**
- [ ] Root MFA enabled
- [ ] No root access keys exist
- [ ] All IAM users have individual credentials
- [ ] All users with console access have MFA
- [ ] IAM Roles used for all service-to-service communication
- [ ] No `AdministratorAccess` attached to application roles
- [ ] IAM Access Analyzer enabled and findings resolved

**Monitoring & Auditing**
- [ ] CloudTrail enabled (all regions, log validation on)
- [ ] AWS Config enabled with security rules
- [ ] GuardDuty enabled
- [ ] Cost Anomaly Detection enabled
- [ ] Budget alerts configured (per environment)

**Cost Management**
- [ ] All resources tagged
- [ ] Tags activated in Cost Explorer
- [ ] Budget alarms via CloudWatch
- [ ] Dev resources scheduled to stop after hours

**Documentation**
- [ ] All IAM policies documented (why does role X need policy Y?)
- [ ] Access review scheduled (quarterly)
- [ ] Incident response playbook exists
