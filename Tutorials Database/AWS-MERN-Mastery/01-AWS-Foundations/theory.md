# Module 01: AWS Foundations — Theory

## Module Overview

**Learning Goals:**
- Understand AWS global infrastructure (Regions, AZs, Edge Locations)
- Master IAM: Users, Groups, Roles, Policies, MFA
- Set up billing alerts and understand cost management
- Apply the Least Privilege Principle from day one
- Know what the AWS Free Tier actually covers

**Why This Module Matters:**
Before you deploy a single line of MERN code to AWS, you need to understand WHO has access to WHAT and WHERE your resources run. Skipping this module causes expensive mistakes, security breaches, and confusing bills.

---

## Section 1: AWS Global Infrastructure

### 1.1 Why Does This Exist?

AWS is a global network of data centers that Amazon built to power its own e-commerce platform, then opened to the public. The infrastructure is designed around three principles:

1. **Proximity** — Your app runs close to your users (low latency)
2. **Redundancy** — Hardware fails; AWS keeps running anyway
3. **Compliance** — Some data legally cannot leave certain countries

As a MERN developer, this matters when you're choosing where to deploy your Node.js API and MongoDB database.

### 1.2 Regions

A **Region** is an independent geographic area containing multiple data centers. Each region is completely isolated — a failure in `us-east-1` does NOT affect `eu-west-1`.

**Currently Available (as of 2025): 33+ regions**

Key regions for MERN developers:

| Region Code | Location | Notes |
|-------------|----------|-------|
| `us-east-1` | N. Virginia | Cheapest, most services available first |
| `us-west-2` | Oregon | Popular for startups |
| `eu-west-1` | Ireland | GDPR compliance for EU users |
| `ap-south-1` | Mumbai | Indian market |
| `ap-southeast-1` | Singapore | Southeast Asia |
| `ap-northeast-1` | Tokyo | Japan/East Asia |

**Real MERN Scenario:**
```
Your SaaS product has users in the USA and Europe.

Naive approach: Deploy everything in us-east-1
→ European users experience 150ms extra latency
→ GDPR says EU user data must stay in EU

Correct approach:
→ Deploy primary infrastructure in us-east-1
→ Deploy EU stack in eu-west-1 (Frankfurt)
→ Use CloudFront edge locations for static React assets globally
```

**How to Choose a Region:**
1. Where are most of your users?
2. Are there data residency requirements (GDPR, HIPAA)?
3. Is the service you need available in that region?
4. What's the cost? (us-east-1 is usually cheapest)

> **Rule of thumb:** Start with `us-east-1`. Switch only when you have a specific reason.

### 1.3 Availability Zones (AZs)

An **Availability Zone** is one or more physical data centers within a Region. Each AZ has independent power, cooling, and networking. AZs within a Region are connected via high-speed private fiber.

```
us-east-1 Region
├── us-east-1a  (Data Center Campus A)
├── us-east-1b  (Data Center Campus B)
├── us-east-1c  (Data Center Campus C)
├── us-east-1d  (Data Center Campus D)
└── us-east-1f  (Data Center Campus F)
```

**Why does this matter for MERN developers?**

A single EC2 instance in `us-east-1a` can go down if that AZ has an issue. If your Node.js API is only running there, your app goes offline.

**High Availability Pattern:**
```
Deploy your Node.js API across MULTIPLE AZs:
- EC2 in us-east-1a + EC2 in us-east-1b
- Load Balancer distributes traffic between them
- If us-east-1a fails → us-east-1b handles everything
```

**Single AZ vs Multi-AZ:**

| | Single AZ | Multi-AZ |
|--|-----------|----------|
| Cost | Lower | Higher (2x resources) |
| Uptime | ~99.9% | ~99.99% |
| Use case | Dev/staging | Production |

### 1.4 Edge Locations

**Edge Locations** are endpoints for AWS CloudFront (CDN). There are 400+ globally. They cache content close to users.

**The difference:**
- Regions = Where your server runs
- AZs = Sub-divisions of a Region
- Edge Locations = Where your static files are cached

**MERN Use Case:**
```
Your React app is built and uploaded to S3 in us-east-1.
A user in Mumbai loads your app:

WITHOUT CloudFront:
User → Internet → us-east-1 (200ms latency)

WITH CloudFront:
User → Mumbai Edge Location (20ms latency)
       (React files cached here from S3)
```

---

## Section 2: IAM — Identity and Access Management

### 2.1 Why IAM Exists

IAM answers one question: **"Who can do what to which AWS resource?"**

Without IAM, everyone would use the same root account (disaster). With IAM, you can create:
- A developer who can only see S3 buckets
- A CI/CD pipeline that can only deploy to ECS
- A monitoring tool that can only read CloudWatch logs

**Real MERN Scenario without IAM discipline:**
```
You give a contractor your AWS credentials.
They accidentally delete your production RDS database.
You have no way to revoke their access quickly.
Your database is gone. Your users' data is gone.
```

**With proper IAM:**
```
You create a separate IAM user for the contractor.
You give them ONLY the permissions they need.
When they finish, you disable their account with one click.
```

### 2.2 Root Account

When you create an AWS account, you get a **root account** — the god account with unlimited power. Treat this like the nuclear launch codes:

- Enable MFA on root immediately
- Create IAM admin user for daily use
- Never use root for programmatic access
- Root is for: changing payment info, closing the account, a few edge-case console tasks

### 2.3 IAM Users

An **IAM User** represents a person or a machine that interacts with AWS.

**Types:**
1. **Console Users** — Log into AWS web console
2. **Programmatic Users** — Have Access Keys, interact via CLI or code (e.g., your CI/CD pipeline)

**Creating an IAM User — What to think about:**
```
Q: Is this a human or a machine?
→ Human: Create IAM User with console access
→ Machine (CI/CD, Lambda, EC2): Use IAM Role instead

Q: What does this user need to do?
→ List only the permissions required
→ Never use AdministratorAccess for application code
```

**Access Key Best Practices:**
- Never commit access keys to Git (biggest MERN developer mistake)
- Rotate keys every 90 days
- Use IAM Roles for EC2/Lambda (no keys needed)
- For local development: `aws configure` stores keys in `~/.aws/credentials`

### 2.4 IAM Groups

A **Group** is a collection of IAM users. Assign policies to groups, not individual users.

**Typical Group Setup for a Startup:**

```
Groups:
├── Developers
│   └── Policies: S3 read/write, EC2 describe, CloudWatch read
├── DevOps
│   └── Policies: EC2 full, ECS full, RDS full, CloudFormation full
├── ReadOnly
│   └── Policies: Read-only access to all services
└── Billing
    └── Policies: Billing console access only
```

**Never manage permissions per-user.** Always use groups.

### 2.5 IAM Roles

A **Role** is like an IAM User but for AWS services and applications. It has no password or access keys — instead, it provides **temporary credentials**.

**When to use Roles:**
1. **EC2 → S3**: Your Node.js API on EC2 needs to upload files to S3
2. **Lambda → DynamoDB**: A Lambda function reads from DynamoDB
3. **ECS Task → Secrets Manager**: A container retrieves database credentials
4. **GitHub Actions → AWS**: CI/CD pipeline deploys to ECS

**Why Roles are better than Access Keys for services:**
```
BAD: Hardcode AWS keys in Node.js app on EC2
→ Keys stored on server disk
→ Keys in environment variables (visible in ps aux)
→ Keys accidentally committed to GitHub

GOOD: Attach IAM Role to EC2 instance
→ App automatically gets temporary credentials
→ No keys to manage or rotate
→ Credentials auto-rotate every 15 minutes
```

**How Roles work:**
```
1. Create Role with policies (what it can do)
2. Attach Role to EC2/Lambda/ECS/etc.
3. AWS automatically issues temporary credentials
4. Your Node.js SDK uses them automatically (no config needed)
5. Credentials expire and auto-renew
```

### 2.6 IAM Policies

A **Policy** is a JSON document that defines permissions. It answers:
- **Effect**: Allow or Deny
- **Action**: What operation (s3:GetObject, ec2:RunInstances)
- **Resource**: Which specific resource (a specific S3 bucket, all EC2 instances)

**Policy Structure:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject"
      ],
      "Resource": "arn:aws:s3:::my-mern-app-uploads/*"
    }
  ]
}
```

**Types of Policies:**

1. **AWS Managed Policies** — Pre-built by AWS (e.g., `AmazonS3FullAccess`, `ReadOnlyAccess`)
   - Fast to use, maintained by AWS
   - Often too broad for production

2. **Customer Managed Policies** — You create and control them
   - Best for production
   - Follow least privilege

3. **Inline Policies** — Attached directly to one user/role
   - Avoid these; harder to manage

**Real-world policy for a Node.js upload service:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowProfileImageUpload",
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::myapp-uploads/profile-images/*"
    },
    {
      "Sid": "AllowReadPublicImages",
      "Effect": "Allow",
      "Action": ["s3:GetObject"],
      "Resource": "arn:aws:s3:::myapp-uploads/*"
    }
  ]
}
```

Note: This policy ONLY allows upload to the `profile-images/` prefix, not the entire bucket.

### 2.7 Multi-Factor Authentication (MFA)

**MFA** requires a second factor (phone app) in addition to a password.

**Required MFA setups:**
1. ✅ Root account — Always, non-negotiable
2. ✅ IAM admin users — Always
3. ✅ Users with billing access — Always
4. ✅ Users with production write access — Highly recommended
5. ⚠️ Read-only developer users — Recommended but optional

**MFA Apps (use one):**
- Google Authenticator
- Authy (supports backup/multi-device)
- 1Password (if you use it as a password manager)

### 2.8 The Least Privilege Principle

**Definition:** Grant only the minimum permissions required to perform a task, and nothing more.

**In practice for a MERN developer:**

```
Your Node.js API needs to:
- Read/write to an S3 bucket
- Read from DynamoDB
- Send emails via SES

WRONG (lazy approach):
→ Attach AdministratorAccess policy
→ "It works, ship it"

RIGHT (least privilege):
→ s3:GetObject, s3:PutObject on ONLY that specific bucket
→ dynamodb:GetItem, dynamodb:PutItem on ONLY that specific table
→ ses:SendEmail for ONLY the email sending domain
```

**Why it matters:**
- If your app is compromised, attackers can only do what your app can do
- A bug in your upload code cannot accidentally delete your database
- Auditors and compliance teams require it

**Policy Evaluation Order:**
```
1. Explicit Deny   → Always wins, no exceptions
2. Explicit Allow  → Grants access
3. Default Deny    → Everything is denied unless explicitly allowed
```

---

## Section 3: Billing, Free Tier & Cost Management

### 3.1 AWS Free Tier

The Free Tier has three types:

| Type | Duration | Example |
|------|----------|---------|
| Always Free | Never expires | 1M Lambda requests/month |
| 12 Months Free | From account creation | 750 hrs/month t2.micro EC2 |
| Trial | Service-specific | 90 days Redshift trial |

**Key Free Tier services for MERN developers:**

| Service | Free Tier Limit |
|---------|----------------|
| EC2 t2.micro | 750 hrs/month (12 months) |
| S3 | 5 GB storage, 20K GET, 2K PUT requests/month (12 months) |
| RDS db.t2.micro | 750 hrs/month (12 months) |
| Lambda | 1M requests + 400,000 GB-seconds/month (always free) |
| CloudFront | 1 TB data transfer + 10M HTTP requests/month (always free) |
| DynamoDB | 25 GB storage + 25 WCUs + 25 RCUs (always free) |
| CloudWatch | 10 custom metrics, 10 alarms (always free) |
| Cognito | 50,000 MAUs (always free) |

> ⚠️ **Free tier traps:** Multi-AZ RDS, data transfer between regions, NAT Gateway — these are NOT free.

### 3.2 Cost Explorer

**Cost Explorer** is your AWS spending dashboard. Use it to:
- See which services are costing money
- Forecast next month's bill
- Filter by service, region, or tag
- Identify unexpected spikes

**First thing to do after account creation:**
1. Enable Cost Explorer (takes 24 hrs to populate data)
2. Set up billing alerts
3. Tag all resources

### 3.3 Billing Alerts & Budgets

**Two types of alerts:**

1. **Billing Alert** (CloudWatch) — Alerts when total charges exceed threshold
2. **Budget** (AWS Budgets) — More granular, per-service budgeting

**For learning:** Set a $10 budget alert.
**For production:** Set per-service budgets.

### 3.4 Resource Tagging

**Tags** are key-value pairs you attach to AWS resources. They're essential for:
- Cost allocation (how much is each project/team spending?)
- Finding resources (which EC2 instances belong to the API?)
- Automation (stop all EC2 with tag `Environment=dev` at night)

**Tag strategy for a MERN startup:**
```
Environment: production | staging | development
Project: my-saas-app
Service: api | frontend | database
Owner: john@company.com
CostCenter: engineering
```

**Apply tags consistently.** Set an SCP (Service Control Policy) to require tags if you're on AWS Organizations.

---

## Key Takeaways

1. **Use `us-east-1` to start** — cheapest, most services available
2. **Never use root account** for daily work
3. **Roles > Access Keys** for any service-to-service communication
4. **Groups > Individual user policies** for team management
5. **Least Privilege** — only grant what's needed
6. **MFA everywhere** on accounts with write access
7. **Tag everything** from day one — you'll thank yourself later
8. **Set billing alerts** before doing anything else
