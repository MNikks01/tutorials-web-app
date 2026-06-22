# Module 15 — AWS Services Priority Guide: Exercises

## Exercise 1: Service Identification

**Scenario:** You're building a portfolio website with:
- React frontend
- Node.js contact form API
- File upload for portfolio images
- "Contact me" button that sends you an email
- Custom domain (yourname.dev)

**Task:** List the AWS services you'd use for each requirement. Justify your choice over alternatives.

**Expected services to identify:**
- Frontend hosting: ?
- CDN + HTTPS: ?
- Custom domain: ?
- Node.js API hosting: ?
- File storage (images): ?
- Email sending: ?
- Credentials (if any): ?

---

## Exercise 2: IAM Policy Writing

**Task:** Write an IAM policy (JSON) for a Node.js ECS task that needs to:
1. Read and write objects in an S3 bucket named `portfolio-uploads-123456789`
2. Get a secret named `production/portfolio/db-creds` from Secrets Manager
3. Write logs to CloudWatch log group `/ecs/portfolio-api`

Requirements:
- Use principle of least privilege (no `*` wildcards on resources)
- Separate statement per service

---

## Exercise 3: Architecture Tier Selection

For each scenario, select the correct architecture tier (Startup/HA/ECS/Multi-Region/SaaS) and justify your choice:

**Scenario A:** A solo developer's side project. Expects 50 users per day. Has a $30/month budget.

**Scenario B:** An e-commerce site for a regional retailer. 5,000 orders/day peak. Cannot afford >5 minutes downtime.

**Scenario C:** A B2B SaaS tool where each customer's data must be strictly isolated from others'. 50 customers, each with 10-100 users.

**Scenario D:** A global financial data service used in New York and London trading hours. RTO must be < 1 minute.

---

## Exercise 4: S3 Presigned URL Implementation

**Task:** Implement a complete 3-step S3 upload flow:

**Backend (Node.js):**
```javascript
// POST /upload/presign
// Returns: { uploadUrl, fileId, key }

// POST /upload/:fileId/confirm
// Verifies upload succeeded via HeadObject
// Returns: { url, size, contentType }
```

**Frontend (React):**
```javascript
// useFileUpload() hook that:
// 1. Calls POST /upload/presign
// 2. Uploads file directly to S3 using XHR (track progress)
// 3. Calls POST /upload/:fileId/confirm
// Returns: { upload, progress, status }
```

Requirements:
- Track upload progress (0–100%)
- Handle errors at each step separately
- Content-Type header must be set on the PUT request

---

## Exercise 5: CloudWatch Investigation

**Task:** Given these CloudWatch Logs Insights queries, explain what each one finds and when you'd use it:

**Query A:**
```
fields @timestamp, message, requestId, userId
| filter level = "ERROR"
| stats count() as errorCount by bin(5m)
| sort @timestamp desc
```

**Query B:**
```
fields @timestamp, duration, path
| filter duration > 1000
| stats avg(duration) as avgMs, count() as requestCount by path
| sort avgMs desc
| limit 10
```

**Query C:**
```
fields @timestamp, message
| filter message like /FATAL|OOM|killed/
| sort @timestamp desc
| limit 50
```

---

## Exercise 6: Secret Rotation Readiness

**Scenario:** Your app uses this pattern to get database credentials:

```javascript
// Current code
const secret = await secretsManager.send(new GetSecretValueCommand({
  SecretId: 'production/myapp/db-creds'
}));
const { host, username, password } = JSON.parse(secret.SecretString);
const pool = new Pool({ host, username, password });
```

**Questions:**
1. What happens when Secrets Manager rotates the password?
2. Rewrite this using the SecretCache pattern (1-hour TTL).
3. Why must the connection pool also be initialized lazily (not at module top level)?

---

## Exercise 7: Cost Estimation

**Estimate the monthly AWS cost for each scenario** (rough order of magnitude is fine):

**Scenario A:** Startup architecture
- EC2 t3.small (1 instance)
- RDS db.t3.micro (single-AZ)
- S3: 10 GB storage, 1 GB transfer out
- CloudFront: 10 GB transfer out
- Route 53: 1 hosted zone

**Scenario B:** HA architecture (same as A but)
- EC2 t3.small (2 instances with ALB)
- RDS db.t3.medium (Multi-AZ)
- NAT Gateway (2 AZs, 10 GB processed)

**Bonus:** Use the AWS Pricing Calculator to verify your estimates.
