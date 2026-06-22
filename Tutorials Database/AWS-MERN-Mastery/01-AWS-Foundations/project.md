# Module 01: Capstone Project — Secure AWS Foundation Setup

## Project: "TaskFlow" AWS Foundation

**Scenario:** You've just been hired as the first engineer at TaskFlow — a MERN-based project management SaaS. Your first task is to set up the AWS account foundation for a team of 5 developers and 2 DevOps engineers. The company has $500/month AWS budget and expects to grow to 10,000 users in 6 months.

**Time estimate:** 2-4 hours

---

## Project Requirements

### 1. Account Security
- [ ] Root account secured with MFA
- [ ] IAM password policy enforced (min 12 chars, MFA required)
- [ ] CloudTrail enabled in all regions
- [ ] AWS Config enabled with security rules

### 2. IAM Structure
Create the following structure using Terraform:

**Groups:**
- `taskflow-developers` — 5 developers
- `taskflow-devops` — 2 DevOps engineers  
- `taskflow-readonly` — for auditors/contractors

**Roles:**
- `taskflow-ec2-api-role` — For Node.js API servers
- `taskflow-lambda-role` — For Lambda functions
- `taskflow-cicd-role` — For GitHub Actions

**Custom Policies (least privilege):**
- `taskflow-s3-uploads-policy`
- `taskflow-secrets-read-policy`
- `taskflow-cloudwatch-write-policy`
- `taskflow-dynamo-readwrite-policy`

### 3. Cost Management
- Monthly budget alert: $500 (warn at 80%)
- Per-service anomaly detection
- Resource tagging policy enforced
- Cost Explorer enabled with tag-based allocation

### 4. Baseline Security Services
- GuardDuty enabled
- IAM Access Analyzer enabled
- Security Hub enabled (optional, extra credit)

---

## Deliverables

### File 1: `terraform/main.tf`
Provider configuration with S3 backend for state storage.

### File 2: `terraform/iam.tf`  
All groups, users, roles, and policies.

### File 3: `terraform/billing.tf`
Budget alerts and Cost Anomaly Detection.

### File 4: `terraform/security.tf`
CloudTrail, Config, GuardDuty, IAM Access Analyzer.

### File 5: `terraform/outputs.tf`
Key ARNs and resource names.

### File 6: `security-audit-report.md`
Run the security audit script from Exercise 6 and document:
- Initial findings
- Actions taken to fix each finding
- Final clean audit output

### File 7: `cost-estimate.md`
Estimated monthly AWS cost for Phase 1 deployment:
- Development environment
- Production environment (when ready)
- Cost optimization opportunities identified

---

## Grading Rubric

| Category | Points | Criteria |
|----------|--------|----------|
| Security | 30 | MFA, CloudTrail, no root keys, GuardDuty |
| IAM Design | 30 | Groups, roles, least privilege policies |
| Terraform | 20 | Clean code, proper use of variables, outputs |
| Cost Management | 10 | Budget alerts, tagging, Cost Explorer |
| Documentation | 10 | Clear comments, security report complete |

**Total: 100 points**

---

## Starter Terraform Code

```hcl
# terraform/main.tf
terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = "us-east-1"

  default_tags {
    tags = {
      Project     = "taskflow"
      ManagedBy   = "terraform"
      Environment = "management"
    }
  }
}

# Get current account info
data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  account_id = data.aws_caller_identity.current.account_id
  region     = data.aws_region.current.name
}
```

---

## Hints

1. For the GitHub Actions OIDC role, the trust policy condition should look like:
```json
{
  "StringLike": {
    "token.actions.githubusercontent.com:sub": 
    "repo:YOUR-ORG/YOUR-REPO:*"
  }
}
```

2. For CloudTrail with log validation:
```hcl
resource "aws_cloudtrail" "main" {
  enable_log_file_validation = true
  include_global_service_events = true
  is_multi_region_trail = true
  # ...
}
```

3. IAM password policy:
```hcl
resource "aws_iam_account_password_policy" "strict" {
  minimum_password_length        = 14
  require_lowercase_characters   = true
  require_uppercase_characters   = true
  require_numbers                = true
  require_symbols                = true
  allow_users_to_change_password = true
  max_password_age               = 90
  password_reuse_prevention      = 12
}
```

---

## Project Submission

When complete, your directory should look like:

```
01-AWS-Foundations/
├── terraform/
│   ├── main.tf
│   ├── iam.tf
│   ├── billing.tf
│   ├── security.tf
│   ├── variables.tf
│   ├── outputs.tf
│   └── terraform.tfvars  (gitignored)
├── security-audit-report.md
└── cost-estimate.md
```

Run `terraform plan` and confirm no errors before `terraform apply`.

After apply, run `terraform output` and save the output — you'll need the role ARNs in Module 02 when you launch EC2 instances.

---

## Bonus Challenges

1. **AWS Organizations** — Create a separate development account and set up cross-account role assumption so your admin user can switch between accounts
2. **SCP** — Write a Service Control Policy that prevents anyone from creating resources outside `us-east-1` (except global services like IAM, Route 53)
3. **Resource Groups** — Create a Resource Group that shows all TaskFlow resources across all services in one view
4. **Automated Compliance** — Write a Lambda function (just the concept) that runs weekly, checks for IAM users without MFA, and sends an email alert

**Congratulations on completing Module 01!** 🎉

When you've finished the project, tell your mentor (or confirm for yourself):
- You can explain IAM Roles vs Users vs Groups clearly
- You can write a least-privilege IAM policy from scratch
- You know how to set up billing alerts
- You understand the Regions/AZ architecture
- You can audit an IAM setup for security issues

**Move to Module 02: EC2 & Backend Deployment →**
