# Module 14 — Real Projects: Capstone

## Build Your Own Full-Stack AWS Application

Using the patterns from all five projects, build a new application from scratch. This is the final course project — it should demonstrate mastery of MERN + AWS integration.

---

## Option A: Job Board (Recommended)

Build a job board where companies post jobs and candidates apply.

### Required Features

**Backend (Node.js + Express):**
- Cognito auth with two user types: `employer` and `candidate` (use Cognito Groups)
- POST /jobs — employer creates job listing
- GET /jobs — public, paginated, filterable by tag/location/salary
- POST /jobs/:id/apply — candidate applies with resume (PDF upload via presigned URL)
- GET /jobs/:id/applications — employer views applications for their job only
- Job listings expire after 30 days (PostgreSQL `expires_at` field)

**Infrastructure:**
- PostgreSQL for jobs + applications (multi-table with FOREIGN KEY constraints)
- S3 for resume PDFs (presigned 3-step upload)
- DynamoDB for saved job bookmarks (USER#id / JOB#id, TTL 90 days)
- Cognito with Groups: Employers and Candidates

**React frontend:**
- Job listing feed with search + filters
- Employer dashboard: my jobs + applicant list per job
- Candidate profile: applied jobs, bookmarked jobs
- PDF resume upload component (3-step presigned flow)

### Stretch Goals
- Email notification via SES when someone applies to a job
- Job expiry cleanup Lambda (EventBridge cron → delete expired listings)
- CloudFront for the React SPA + resume CDN delivery

---

## Option B: Knowledge Base / Wiki

Build a team knowledge base where members create and search articles.

### Required Features

**Backend:**
- Cognito auth (organization = tenant, use custom attribute)
- PostgreSQL: articles table with full-text search (`to_tsvector` / `plainto_tsquery`)
- S3: image attachments (presigned upload)
- PostgreSQL RLS: each organization's articles are isolated
- Version history: store article revisions in a separate table

**React frontend:**
- Markdown editor with preview
- Full-text search with highlighted matches
- Article list with category filter
- Version history sidebar

---

## Deliverables

### 1. Source Code
Complete, deployable Node.js + React source code in:
```
14-Real-Projects/06-your-project/
├── src/
│   ├── server.js
│   ├── routes/
│   ├── middleware/
│   └── services/
├── src/frontend/
├── Dockerfile
└── package.json
```

### 2. Terraform
At minimum:
- S3 bucket(s)
- DynamoDB table(s)
- ECS task definition
- Secrets Manager secret
- IAM roles (task + execution)

### 3. README
Document:
- Architecture diagram (ASCII art)
- Local setup instructions
- Environment variables required
- API endpoint list with example requests/responses

### 4. Production Checklist
Before submitting, verify:
- [ ] No hardcoded credentials (`git grep -r "AKIA"` returns nothing)
- [ ] All routes have auth middleware (except public ones)
- [ ] All DB queries parameterized (no string concatenation)
- [ ] Graceful shutdown handles SIGTERM
- [ ] Health check endpoint returns 200 without DB dependency
- [ ] Docker image runs as non-root user
- [ ] Error responses don't expose stack traces in production

---

## Grading Rubric (Self-Assessment)

| Category | Points | Criteria |
|----------|--------|----------|
| Auth | 20 | Cognito JWT verified with aws-jwt-verify |
| DB design | 20 | Appropriate schema, indexes, no N+1 queries |
| File upload | 15 | 3-step presigned flow, not proxied through backend |
| Security | 20 | No hardcoded creds, parameterized queries, input validation |
| AWS patterns | 15 | SecretCache, proper IAM roles, structured logging |
| Code quality | 10 | Error handling, graceful shutdown, readable code |
| **Total** | **100** | |
