# Module 01: Architecture Diagrams

## Diagram 1: AWS Global Infrastructure Overview

```
                        AWS GLOBAL INFRASTRUCTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ┌─────────────────────────────────────────────────────────────┐
  │                    AWS REGION: us-east-1                    │
  │                    (N. Virginia, USA)                       │
  │                                                             │
  │   ┌──────────────┐   ┌──────────────┐   ┌──────────────┐  │
  │   │      AZ      │   │      AZ      │   │      AZ      │  │
  │   │  us-east-1a  │   │  us-east-1b  │   │  us-east-1c  │  │
  │   │              │   │              │   │              │  │
  │   │  [Data Ctr]  │   │  [Data Ctr]  │   │  [Data Ctr]  │  │
  │   │  [Data Ctr]  │   │  [Data Ctr]  │   │              │  │
  │   └──────┬───────┘   └──────┬───────┘   └──────┬───────┘  │
  │          └─────────────────┼─────────────────────┘         │
  │                     High-Speed Fiber                        │
  └─────────────────────────────────────────────────────────────┘
            │                                      │
            │                                      │
  ┌─────────▼─────────────┐          ┌─────────────▼──────────┐
  │   REGION: eu-west-1   │          │  REGION: ap-south-1    │
  │   (Ireland)           │          │  (Mumbai)              │
  │   AZs: a, b, c        │          │  AZs: a, b, c          │
  └───────────────────────┘          └────────────────────────┘

  EDGE LOCATIONS (400+ worldwide):
  ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐ ┌────┐
  │ NY │ │ LA │ │ LN │ │ FR │ │ MU │ │ TK │ │ SG │ │ SY │
  └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘ └────┘
  New York  LA  London  Frankfurt  Mumbai  Tokyo  Singapore  Sydney

  Edge Locations cache CloudFront content (your React app builds, images)
```

---

## Diagram 2: MERN App on AWS — Basic Deployment

```
MERN APPLICATION DEPLOYMENT (BASIC)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

                              ┌───────────┐
                              │  User     │
                              │ Browser   │
                              └─────┬─────┘
                                    │
                    ┌───────────────┼───────────────┐
                    │               │               │
                    ▼               ▼               ▼
           ┌──────────────┐  ┌──────────────┐  ┌──────────────┐
           │  CloudFront  │  │  Route 53    │  │  CloudFront  │
           │  Edge (NY)   │  │  DNS         │  │  Edge (LN)   │
           │              │  └──────┬───────┘  │              │
           └──────┬───────┘         │           └──────┬───────┘
                  │                 │                  │
                  └────────────┬────┘              ────┘
                               │
            ┌──────────────────┼──────────────────────┐
            │                  │                       │
            ▼                  ▼                       ▼
  ┌──────────────────┐  ┌──────────────┐  ┌──────────────────┐
  │     S3 Bucket    │  │  AWS Region  │  │     Route 53     │
  │  (React Build)   │  │  us-east-1   │  │  api.myapp.com   │
  │  app.myapp.com   │  │              │  │    ↓             │
  └──────────────────┘  │  ┌────────┐  │  └──────────────────┘
                         │  │  EC2   │  │
                         │  │t3.small│  │
                         │  │        │  │
                         │  │Node.js │  │
                         │  │ + PM2  │  │
                         │  │ :3000  │  │
                         │  └───┬────┘  │
                         │      │       │
                         │  ┌───▼────┐  │
                         │  │ Atlas  │  │
                         │  │MongoDB │  │
                         │  │ :27017 │  │
                         │  └────────┘  │
                         └──────────────┘

  Traffic Flow:
  React App: User → CloudFront Edge → S3 (cached at edge after first load)
  API calls: User → Route 53 → EC2 (Node.js) → MongoDB
```

---

## Diagram 3: IAM Structure for a MERN Startup

```
IAM STRUCTURE: MERN Startup
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

AWS Account
│
├── ROOT ACCOUNT (locked away, MFA enabled)
│
├── IAM USERS
│   ├── john@company.com    ──▶ Group: Developers
│   ├── sarah@company.com   ──▶ Group: Developers
│   ├── devops@company.com  ──▶ Group: DevOps
│   └── ci-cd-pipeline      ──▶ Programmatic only (Access Keys)
│
├── IAM GROUPS
│   ├── Developers
│   │   └── Policies:
│   │       ├── S3ReadWrite (custom) → only dev S3 buckets
│   │       ├── CloudWatchReadOnly
│   │       └── EC2Describe
│   │
│   ├── DevOps
│   │   └── Policies:
│   │       ├── AdministratorAccess (limited environments)
│   │       └── BillingReadOnly
│   │
│   └── Billing
│       └── Policies:
│           └── AWSBillingReadOnlyAccess
│
├── IAM ROLES (for AWS services)
│   ├── EC2-NodeAPI-Role
│   │   └── Policies:
│   │       ├── S3 read/write → uploads bucket only
│   │       ├── SecretsManager read → app secrets only
│   │       └── CloudWatch write → logs only
│   │
│   ├── Lambda-ImageProcessor-Role
│   │   └── Policies:
│   │       ├── S3 read/write → specific bucket
│   │       └── CloudWatch write
│   │
│   └── ECS-TaskRole
│       └── Policies:
│           ├── SecretsManager read
│           ├── DynamoDB read/write → specific table
│           └── SQS send/receive → specific queue
│
└── IAM POLICIES (Customer Managed)
    ├── S3-Uploads-ReadWrite.json
    ├── DynamoDB-Users-Table.json
    ├── SecretsManager-AppSecrets.json
    └── CloudWatch-Logs-Write.json
```

---

## Diagram 4: IAM Policy Evaluation Flow

```
IAM POLICY EVALUATION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Request: "EC2 wants to s3:DeleteObject on my-prod-bucket"

                    ┌─────────────────┐
                    │  API Request    │
                    │ (with identity) │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │ Is there an     │
                    │ EXPLICIT DENY?  │
                    └────────┬────────┘
                       YES   │   NO
                       ┌─────┘   └─────┐
                       ▼               ▼
                   ┌───────┐    ┌─────────────┐
                   │ DENY  │    │ Is there an │
                   │       │    │ EXPLICIT    │
                   └───────┘    │ ALLOW?      │
                                └──────┬──────┘
                                 YES   │   NO
                                 ┌─────┘   └─────┐
                                 ▼               ▼
                             ┌───────┐       ┌───────┐
                             │ ALLOW │       │ DENY  │
                             │       │       │(default)
                             └───────┘       └───────┘

Key Rule: EXPLICIT DENY always wins, even if there's an ALLOW elsewhere.

Example scenario:
- EC2 Role has: s3:* Allow on my-prod-bucket/*
- SCP (Org level) has: s3:DeleteObject Deny on *
→ RESULT: EC2 cannot delete objects (Deny wins)
```

---

## Diagram 5: Billing & Cost Management

```
AWS BILLING FLOW FOR MERN APP
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Resources Running → Usage Measured → Bill Generated → You Pay

┌──────────────────────────────────────────────────────────────┐
│  Example Monthly Bill: Small MERN App                        │
│                                                              │
│  Service           Usage              Cost                   │
│  ─────────────────────────────────────────────              │
│  EC2 t3.small      720 hrs            $15.18/mo             │
│  RDS t3.micro      720 hrs            $25.92/mo             │
│  S3 Storage        10 GB              $0.23/mo              │
│  S3 Requests       100K GET           $0.04/mo              │
│  CloudFront        50 GB transfer     $4.25/mo              │
│  Route 53          1 hosted zone      $0.50/mo              │
│  Data Transfer Out 20 GB              $1.80/mo              │
│  ─────────────────────────────────────────────              │
│  TOTAL:                                ~$47.92/mo           │
└──────────────────────────────────────────────────────────────┘

                         ┌─────────────────┐
                         │  AWS BUDGETS    │
                         │                 │
                         │  Monthly: $60   │◀── You set this
                         │  Alert at: 80%  │
                         │    ($48)        │
                         └────────┬────────┘
                                  │
                    Alert triggered at $48 →
                    Email: "You've hit 80% of budget"

COST EXPLORER VIEW:
┌────────────────────────────────────────────┐
│  Spending by Service (Last 30 days)        │
│                                            │
│  RDS      ████████████████  $25.92 (54%)  │
│  EC2      ████████          $15.18 (32%)  │
│  CloudFnt ██               $4.25  (9%)   │
│  Other    █                $2.57  (5%)   │
│                                            │
│  Total: $47.92                             │
└────────────────────────────────────────────┘
```

---

## Diagram 6: Region Selection Decision Tree

```
HOW TO CHOOSE AN AWS REGION
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

                    Where are your users?
                            │
           ┌────────────────┼────────────────┐
           │                │                │
           ▼                ▼                ▼
         USA            Europe           Asia/Pacific
           │                │                │
           ▼                ▼                ▼
      us-east-1        eu-west-1        ap-south-1
      (cheapest)    or eu-central-1    (Mumbai/India)
                       (Frankfurt)  or ap-southeast-1
                                       (Singapore)
                                    or ap-northeast-1
                                       (Tokyo)

Do you have compliance requirements?
           │
     ┌─────┼─────┐
     │           │
     ▼           ▼
   GDPR        HIPAA
(EU data must (US healthcare)
 stay in EU)
     │           │
     ▼           ▼
eu-west-1    us-east-1 or
or            us-west-2
eu-central-1  (with HIPAA BAA)

When in doubt: us-east-1
- Cheapest
- New services launch here first
- Most documentation/tutorials use it
```
