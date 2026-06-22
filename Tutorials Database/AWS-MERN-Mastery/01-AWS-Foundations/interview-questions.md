# Module 01: Interview Questions

> These are real questions asked in AWS/Cloud engineering interviews for MERN developers.
> For each question, write your own answer first, then check against the model answer.

---

## Level 1: Beginner Questions

### Q1: What is the difference between a Region and an Availability Zone?

**Model Answer:**
A Region is a geographic area (like `us-east-1` in Northern Virginia) that contains multiple isolated data centers called Availability Zones. Each AZ has independent power, cooling, and networking. AZs within a Region are physically separated but connected via low-latency private fiber. The key point is that if one AZ goes down, others remain operational.

For a MERN developer, this means you deploy EC2 instances across multiple AZs for high availability — if one data center fails, your app keeps running.

---

### Q2: What is the difference between an IAM User and an IAM Role?

**Model Answer:**
An IAM User represents a specific person or machine with permanent credentials (username/password for console, or access key/secret key for CLI). Users are for humans or long-running processes that need consistent identity.

An IAM Role is for temporary access. It has no permanent credentials — instead, it issues short-lived tokens when assumed. Roles are used by AWS services (EC2, Lambda, ECS) to access other AWS services. For example, an EC2 instance running Node.js assumes an IAM Role to get temporary credentials for accessing S3.

Key difference: **Users have permanent credentials; Roles have temporary credentials that auto-rotate.**

---

### Q3: What is the Least Privilege Principle?

**Model Answer:**
Least Privilege means granting only the minimum permissions required to perform a specific task — nothing more.

Example: A Node.js API that only needs to upload files to one S3 bucket should have a policy that allows `s3:PutObject` on ONLY that specific bucket ARN. It should NOT have `s3:*` or `AdministratorAccess`.

This limits blast radius — if the application is compromised, an attacker can only do what the application could do.

---

### Q4: What is MFA and why is it important?

**Model Answer:**
MFA (Multi-Factor Authentication) requires two or more forms of verification: something you know (password) + something you have (phone with authenticator app). Even if an attacker steals your password, they cannot log in without the second factor.

For AWS: MFA is critical on the root account (which has unlimited power) and on any IAM user with console access or sensitive permissions. Without MFA, a stolen password means full account compromise.

---

### Q5: What are the main types of IAM policies?

**Model Answer:**
1. **AWS Managed Policies** — Pre-built by AWS (e.g., `AmazonS3FullAccess`). Easy to use but often overly broad.
2. **Customer Managed Policies** — You create them. Allows precise, least-privilege control. Best for production.
3. **Inline Policies** — Attached directly to a single user, group, or role. Hard to manage at scale. Avoid unless you need resource-specific policies tied to one entity.

---

## Level 2: Intermediate Questions

### Q6: Why should you never use the root account for daily operations?

**Model Answer:**
The root account has unrestricted access to everything — it can delete all resources, close the account, change billing details, and bypass IAM policies. There is no way to restrict root with IAM policies. If root credentials are compromised, the attacker has unlimited power.

Best practice: Enable MFA on root immediately, create an IAM admin user for daily work, and only use root for a very short list of tasks (changing payment method, closing account, certain service activations that require root).

---

### Q7: How does an EC2 instance access S3 without hardcoding credentials?

**Model Answer:**
Through an IAM Role assigned to the EC2 instance profile. When you attach an IAM Role to an EC2 instance:

1. The EC2 instance metadata service (IMDS at `169.254.169.254`) provides temporary credentials
2. The AWS SDK automatically retrieves these credentials from the metadata endpoint
3. Credentials are valid for ~1 hour and auto-rotate
4. No access keys are stored anywhere on the instance

In Node.js, this works automatically:
```javascript
const { S3Client } = require('@aws-sdk/client-s3');
const s3 = new S3Client({ region: 'us-east-1' });
// SDK automatically finds credentials from EC2 metadata
```

---

### Q8: What is the difference between AWS Free Tier "Always Free" and "12 Months Free"?

**Model Answer:**
- **Always Free** — Never expires, for any AWS account, as long as you stay within the limits. Examples: 1 million Lambda requests/month, 25 GB DynamoDB storage, 50,000 Cognito MAUs.
- **12 Months Free** — Available for the first 12 months after account creation. Examples: 750 hours/month of t2.micro EC2, 5 GB S3 storage, 750 hours/month of db.t2.micro RDS.

Key trap: t2.micro EC2 and db.t2.micro RDS are only free for 12 months. After that, they cost money. The moment you create the account, the 12-month clock starts.

---

### Q9: What is the order of IAM policy evaluation?

**Model Answer:**
1. **Explicit Deny** — If any policy denies an action, it's denied. Period. Even if another policy allows it.
2. **Explicit Allow** — If a policy allows an action and nothing denies it, the action is allowed.
3. **Implicit Deny (default)** — Everything is denied unless explicitly allowed.

Important: An explicit Deny ALWAYS overrides an explicit Allow. This is why Service Control Policies (SCPs) in AWS Organizations work — they can deny actions that would otherwise be allowed by IAM policies.

---

### Q10: If you accidentally commit AWS credentials to GitHub, what do you do?

**Model Answer:**
Act immediately — GitHub bots and malicious scanners find credentials within minutes.

1. **Immediately invalidate the key** in IAM console → Your user → Security credentials → Delete the compromised access key
2. **Create new credentials** for yourself
3. **Check CloudTrail** for unauthorized API calls made with the leaked key
4. **Review your bill** for unexpected charges (crypto mining is common)
5. **Remove from git history** — use BFG Repo Cleaner or `git filter-branch`
6. **Never push again** — update `.gitignore` to include `.env` files
7. **Contact AWS Support** if large unauthorized charges — they sometimes waive them if reported quickly

---

## Level 3: Advanced Questions

### Q11: How would you set up IAM for a multi-environment MERN application (dev/staging/prod)?

**Model Answer:**
Best approach: Use AWS Organizations with separate accounts per environment.

- **Management Account** — Billing only, AWS Organizations control
- **Development Account** — Developers have broad access, no cost impact on production
- **Staging Account** — Mirrors production permissions, used for pre-release testing
- **Production Account** — Highly restricted, least privilege, MFA required for any changes

Cross-account access uses IAM Roles with trust policies that allow specific accounts to assume them. A developer in the dev account assumes a read-only role in prod to investigate an issue — they never get prod credentials directly.

This provides blast radius isolation: a mistake in dev cannot affect production.

---

### Q12: What is OIDC (OpenID Connect) in the context of IAM Roles, and why is it better than IAM Users for GitHub Actions CI/CD?

**Model Answer:**
OIDC allows GitHub Actions to exchange a short-lived GitHub token for AWS credentials without storing any long-lived access keys. Here's how it works:

1. You create an IAM OIDC Identity Provider in AWS pointed at `token.actions.githubusercontent.com`
2. You create an IAM Role with a trust policy that allows GitHub's OIDC provider to assume it, scoped to your specific repo/branch
3. In GitHub Actions, a workflow step requests an OIDC token from GitHub, then exchanges it for AWS temporary credentials
4. Credentials last for 15 minutes and are only issued during the workflow run

Why better than IAM Users for CI/CD:
- No static access keys to store as GitHub secrets (common security risk)
- Credentials auto-expire after the job
- You can scope access to specific repos and branches
- Audit trail shows exactly which workflow run used the credentials

---

### Q13: Explain the difference between resource-based policies and identity-based policies in IAM.

**Model Answer:**
**Identity-based policies** are attached to IAM identities (users, groups, roles) and control what that identity can do. Example: A policy on an IAM Role that allows `s3:GetObject`.

**Resource-based policies** are attached directly to the resource (like an S3 bucket policy or Lambda resource policy) and control who can access that resource. They can grant access to external AWS accounts or AWS services.

Key difference: Resource-based policies can grant cross-account access in one step. Identity-based policies require both accounts to have matching permissions for cross-account access.

MERN example:
- S3 Bucket Policy (resource-based): "Allow any request from CloudFront OAC to get objects"
- IAM Role policy (identity-based): "Allow EC2 to put objects in S3 bucket"

---

### Q14: How does AWS billing work for data transfer, and what's the most common billing surprise for MERN developers?

**Model Answer:**
AWS charges for data **leaving** AWS (egress) but not for data entering (ingress). Intra-region data transfer between AWS services is often free or very cheap; inter-region transfer costs ~$0.02/GB.

The most common billing surprises for MERN developers:

1. **NAT Gateway** — Costs $0.045/hour + $0.045/GB processed. Developers create a VPC with a NAT Gateway for "proper setup," forget it's running, and pay $35+/month for nothing.

2. **Data transfer out** — Your Node.js API returns large JSON responses. At 100GB/month, that's $9. At 1TB, that's $90. Often overlooked.

3. **RDS Multi-AZ in testing** — Developers enable Multi-AZ to "test the feature," forget to disable it, pay 2x the single-AZ price.

4. **Elastic IPs not attached** — Unattached Elastic IPs cost $0.005/hour = $3.72/month each.

5. **Running t2.micro after 12 months** — Free tier expires. EC2 now costs $8-15/month.

---

## Common Trick Questions

### Q: "Can a root user be restricted by IAM policies?"
**Answer:** No. IAM policies cannot restrict the root user. The only restrictions on root are: SCPs in AWS Organizations (which can restrict root in member accounts), and the fact that root cannot do everything via the API (some tasks require the root account console). This is why you never use root — there's no safety net.

### Q: "Can an IAM user in account A access resources in account B?"
**Answer:** Yes, through cross-account IAM Roles. Account B creates a role that trusts account A, and a user in account A assumes that role. This is the standard pattern for cross-account access. Direct IAM user credentials cannot span accounts.

### Q: "What happens if there's both an Allow and a Deny for the same action?"
**Answer:** Deny wins, always. This is the fundamental rule of IAM policy evaluation. An explicit Deny anywhere in the policy chain (including SCPs) always overrides an Allow.
