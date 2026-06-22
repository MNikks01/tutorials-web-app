# Module 01: Common Mistakes — AWS Foundations

## Mistake #1: Using the Root Account for Everything

**What developers do:**
```
Create AWS account → Use root email/password daily → Deploy everything as root
```

**Why it's dangerous:**
- Root has unlimited access — no safety net
- If credentials are leaked, everything is compromised
- You can't restrict root with IAM policies
- AWS explicitly warns against this

**The fix:**
```
1. Create an IAM admin user immediately after account creation
2. Enable MFA on root
3. Log out of root
4. Only use root for: changing payment method, closing account, enabling services
   that require root (a very short list)
```

---

## Mistake #2: Hardcoding AWS Credentials in Code

**What developers do:**
```javascript
// server.js — DON'T DO THIS
const s3 = new AWS.S3({
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',      // hardcoded!
  secretAccessKey: 'wJalrXUtnFEMI/K7MDENG',  // hardcoded!
  region: 'us-east-1'
});
```

Or in environment variables that get committed:
```bash
# .env — accidentally committed to git
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG
```

**Real consequences:**
- GitHub's bots scan for AWS credentials 24/7
- Keys are found within minutes of being pushed
- Attackers spin up thousands of EC2 instances for crypto mining
- You get a bill for $50,000 overnight

**The fix:**
```javascript
// For EC2/Lambda/ECS: Use IAM Roles (no credentials needed)
const { S3Client } = require('@aws-sdk/client-s3');
const s3 = new S3Client({ region: 'us-east-1' });
// AWS SDK automatically finds credentials from the attached IAM Role

// For local development: Use aws configure or profiles
// ~/.aws/credentials (managed by aws configure, not in your project)

// ALWAYS add .env to .gitignore
// NEVER add credentials to environment variables in Docker images
```

**If you accidentally commit credentials:**
```bash
# 1. IMMEDIATELY revoke the key in IAM console
# 2. Create new keys
# 3. Remove from git history (git-secrets, BFG Repo Cleaner)
# 4. Check CloudTrail for unauthorized usage
# 5. Review your bill immediately
```

---

## Mistake #3: Giving AdministratorAccess to Application Code

**What developers do:**
```
"My Node.js app needs to access S3, so I'll give it AdministratorAccess. 
It'll work for sure!"
```

**Why it's dangerous:**
- If your app is compromised, the attacker can do ANYTHING:
  - Delete all S3 buckets
  - Create IAM users
  - Spin up expensive EC2 instances
  - Access your database
  - Read all secrets

**The fix:**
```json
// Only grant what the app actually needs:
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::my-specific-bucket/uploads/*"
    }
  ]
}
```

---

## Mistake #4: Ignoring Billing Alerts

**What happens:**
1. Developer launches a `p3.16xlarge` GPU instance to test something
2. Forgets to stop it
3. Next month: $8,000+ bill
4. AWS DOES NOT automatically stop running resources

**Common billing surprises for MERN developers:**

| Scenario | Monthly Cost |
|----------|-------------|
| NAT Gateway (forgotten running) | $32+/month |
| RDS Multi-AZ (testing feature) | $50+/month |
| Elastic IP (unattached to instance) | $3.72/month |
| p3.xlarge EC2 (forgotten running) | $731/month |
| Data transfer (high traffic app) | Variable |

**The fix:**
```bash
# Set up BEFORE doing anything else:
# 1. Budget alert at $20/month (for learning)
# 2. CloudWatch billing alarm
# 3. AWS Cost Anomaly Detection (free service)

# Verify no expensive resources are running:
aws ec2 describe-instances --filters "Name=instance-state-name,Values=running" \
  --query 'Reservations[*].Instances[*].[InstanceType,LaunchTime,Tags]'

aws rds describe-db-instances \
  --query 'DBInstances[*].[DBInstanceIdentifier,DBInstanceClass,DBInstanceStatus]'
```

---

## Mistake #5: Not Using Multi-AZ for Production

**What developers do:**
```
Deploy everything in us-east-1a
→ AWS has an AZ outage (happens occasionally)
→ App goes down completely
→ Angry customers
```

**The fix:**
- EC2: Use Auto Scaling Groups across 2+ AZs
- RDS: Enable Multi-AZ
- ECS: Spread tasks across AZs

---

## Mistake #6: Confusing IAM Roles with IAM Users

**Common confusion:**
```
"My Lambda function needs to access DynamoDB. 
Let me create an IAM User and put the access keys in Lambda environment variables."
```

**Why this is wrong:**
- Lambda should use IAM Roles (attached to the function)
- Roles provide temporary credentials that rotate automatically
- No keys to store, no keys to leak
- IAM Users are for PEOPLE, not services

**Correct approach:**
```
Lambda Function → has → IAM Role → with → DynamoDB policy
EC2 Instance → has → IAM Role (via Instance Profile) → with → S3 policy
ECS Task → has → IAM Task Role → with → Secrets Manager policy
```

---

## Mistake #7: Deploying Everything in One Region Without Planning

**What developers do:**
- Deploy to `us-east-1` (fine)
- User base grows internationally
- European users complain about slow load times
- GDPR requires EU data to stay in EU
- Retrofitting multi-region is very expensive

**The fix:**
```
Before you launch:
1. Where are 80% of your users? → Deploy primary there
2. Do you expect international growth? → Plan CDN strategy early
3. Any compliance requirements? → Address upfront

Early decisions:
- Use CloudFront from day 1 (global CDN for React)
- Use global tables in DynamoDB if planning global DB
- Design your VPC to support future regions
```

---

## Mistake #8: Not Tagging Resources

**What happens:**
```
6 months in, you have:
- 12 EC2 instances
- 30 S3 buckets  
- 5 RDS instances
- Multiple Lambda functions

You can't tell:
- Which resources belong to which project
- Which environment (dev/staging/prod) they're in
- Who created them or why
- How much each project costs
```

**The fix:**
```bash
# Make tagging mandatory from day 1
# Create a tagging policy in IAM:
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "RequireTags",
    "Effect": "Deny",
    "Action": ["ec2:RunInstances"],
    "Resource": "*",
    "Condition": {
      "Null": {
        "aws:RequestedRegion": "true",
        "aws:ResourceTag/Environment": "true",
        "aws:ResourceTag/Project": "true"
      }
    }
  }]
}
```

---

## Mistake #9: Sharing Access Keys Between Team Members

**What teams do:**
```
"Just use my access keys for now, we'll sort out individual accounts later"
→ "Later" never comes
→ Impossible to audit who did what
→ When someone leaves, you can't revoke just their access
→ Everyone's development machine becomes a security risk
```

**The fix:**
```
1. Each team member gets their own IAM User
2. Permissions via Groups
3. Use AWS SSO (IAM Identity Center) for larger teams
4. For CI/CD: use IAM Roles with OIDC (not access keys)
```

---

## Mistake #10: Ignoring CloudTrail

**What developers miss:**
- CloudTrail logs every API call made in your account
- Who created that instance? CloudTrail knows
- Who deleted that S3 object? CloudTrail knows
- When was that secret accessed? CloudTrail knows

**Enable CloudTrail immediately:**
```bash
aws cloudtrail create-trail \
  --name my-account-trail \
  --s3-bucket-name my-cloudtrail-logs \
  --include-global-service-events \
  --is-multi-region-trail

aws cloudtrail start-logging --name my-account-trail
```

---

## Quick Reference: Red Flags to Avoid

```
❌ Using root account credentials in code
❌ Sharing IAM user credentials between services
❌ Policy with "Resource": "*" and "Action": "*" 
❌ EC2 instances running 24/7 in dev environment
❌ No billing alerts configured
❌ .env files with AWS credentials committed to Git
❌ Using us-east-1 for EU users without CloudFront
❌ Single AZ deployment for production databases
❌ No CloudTrail enabled
❌ No resource tagging strategy
```

```
✅ IAM Roles for all AWS services (EC2, Lambda, ECS)
✅ Least privilege — only what's needed
✅ MFA on all human accounts
✅ Billing alerts before doing anything else
✅ Tags on every resource from day one
✅ Individual IAM users per team member
✅ CloudTrail enabled in all regions
✅ Separate AWS accounts for dev/staging/prod (advanced)
✅ Use .gitignore for .env files
✅ Use Secrets Manager instead of .env for production secrets
```
