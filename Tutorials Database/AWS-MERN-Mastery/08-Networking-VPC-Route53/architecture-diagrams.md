# Module 08 — Networking (VPC & Route 53): Architecture Diagrams

## 1. Three-Tier VPC Architecture

```
Internet
    │
    ▼
┌─────────────────────────────────────────────────────────────┐
│                    AWS Region (us-east-1)                   │
│                                                             │
│  ┌──────────────────────────────────────────────────────┐   │
│  │                      VPC (10.0.0.0/16)               │   │
│  │                                                      │   │
│  │  ┌─── Public Subnet (AZ-a) ──┐  ┌── Public (AZ-b) ─┐│   │
│  │  │  ALB  │  NAT GW  │  EIP   │  │  ALB  │  NAT GW  ││   │
│  │  └───────────────────────────┘  └──────────────────-┘│   │
│  │              │  Route: 0.0.0.0/0 → IGW               │   │
│  │  ┌─── Private Subnet (AZ-a) ─┐  ┌── Private (AZ-b) ─┐   │
│  │  │    ECS Tasks / EC2         │  │   ECS Tasks / EC2  │   │
│  │  └───────────────────────────┘  └───────────────────-┘   │
│  │              │  Route: 0.0.0.0/0 → NAT GW              │   │
│  │  ┌─── DB Subnet (AZ-a) ──────┐  ┌── DB Subnet (AZ-b) ─┐  │
│  │  │    RDS Primary             │  │   RDS Standby (MAUX) │  │
│  │  └───────────────────────────┘  └────────────────────-─┘  │
│  │              │  No default route (isolated)             │   │
│  └──────────────────────────────────────────────────────┘   │
│                                                             │
└─────────────────────────────────────────────────────────────┘

Security Group Layers:
  Internet → ALB SG (80, 443)
  ALB SG  → App SG (5000)
  App SG  → DB SG  (5432)
```

---

## 2. Traffic Flow: Browser Request → DB Query

```
User Browser
     │  HTTPS (443)
     ▼
Route 53 (api.example.com)
     │  Alias → ALB DNS
     ▼
ALB (Public Subnet, AZ-a or AZ-b)
     │  HTTP (5000) — TLS terminated at ALB
     ▼
ECS Task (Private Subnet)
     │  Node.js Express app
     ├──→ S3 (via S3 Gateway Endpoint — no NAT cost)
     ├──→ Secrets Manager (via Interface Endpoint — no NAT cost)
     └──→ RDS (DB Subnet, same AZ preferred)

Outbound internet (npm, external APIs):
ECS Task → NAT Gateway (Public Subnet) → Internet Gateway → Internet
```

---

## 3. HA NAT Gateway Design

```
┌─────────── AZ-a ────────────┐   ┌─────────── AZ-b ────────────┐
│                             │   │                             │
│  Private Subnet (10.0.10.0) │   │  Private Subnet (10.0.11.0) │
│  ECS Task                   │   │  ECS Task                   │
│      │                      │   │      │                      │
│      ▼ Route Table          │   │      ▼ Route Table          │
│  0.0.0.0/0 → NAT GW-a       │   │  0.0.0.0/0 → NAT GW-b       │
│      │                      │   │      │                      │
│  Public Subnet (10.0.0.0)   │   │  Public Subnet (10.0.1.0)   │
│  NAT GW-a  (EIP: 1.2.3.4)   │   │  NAT GW-b  (EIP: 5.6.7.8)   │
│      │                      │   │      │                      │
└──────┼──────────────────────┘   └──────┼──────────────────────┘
       │                                 │
       └─────────── IGW ─────────────────┘
                    │
                Internet

Why per-AZ NAT GW: If AZ-a fails and both route to same NAT GW in AZ-a,
all ECS tasks in AZ-b lose internet access even though AZ-b is healthy.
Cost: ~$32/month per NAT GW ($0.045/hr × 720hr) — accept this for HA.
```

---

## 4. VPC Endpoints — Cost Saving Architecture

```
Without VPC Endpoints (NAT Gateway processes all traffic):
  ECS Task → NAT GW ($0.045/GB) → Internet → AWS API endpoint

With S3 Gateway Endpoint (FREE):
  ECS Task → S3 Gateway Endpoint → S3
  (No NAT processing, no cost per GB for S3)

With Secrets Manager Interface Endpoint ($7.30/month):
  ECS Task → ENI in Private Subnet → Secrets Manager
  (Avoids NAT cost if accessing Secrets Manager frequently)

ROI Example:
  S3 transfers: 100 GB/month
  Without endpoint: 100 × $0.045 = $4.50/month via NAT
  With S3 endpoint:  $0 (Gateway endpoint is free)
  Monthly saving: $4.50 → Endpoint pays for itself

  Secrets Manager Interface endpoint: $7.30/month
  Breakeven: ~162 GB of Secrets Manager traffic via NAT
  For most apps: S3 endpoint always wins, SM endpoint rarely wins
```

---

## 5. Route 53 Routing Policies Comparison

```
┌──────────────────┬─────────────────────────────────────────────────┐
│ Routing Policy   │ Use Case                                        │
├──────────────────┼─────────────────────────────────────────────────┤
│ Simple           │ Single resource, no health checks               │
│                  │ example.com → 1.2.3.4                           │
├──────────────────┼─────────────────────────────────────────────────┤
│ Weighted         │ A/B testing, gradual traffic shifts             │
│                  │ New EC2: weight=10, Old EC2: weight=90          │
├──────────────────┼─────────────────────────────────────────────────┤
│ Latency          │ Multi-region: route to lowest-latency region    │
│                  │ US users → us-east-1, EU users → eu-west-1      │
├──────────────────┼─────────────────────────────────────────────────┤
│ Failover         │ Active-passive DR                               │
│                  │ Primary: ALB in us-east-1                       │
│                  │ Secondary: ALB in us-west-2 (health-checked)   │
├──────────────────┼─────────────────────────────────────────────────┤
│ Geolocation      │ Compliance (EU data stays in EU)                │
│                  │ EU users → eu-west-1 regardless of latency      │
├──────────────────┼─────────────────────────────────────────────────┤
│ Multivalue       │ DNS-based load balancing (health-checked)       │
│                  │ Returns up to 8 healthy IPs                     │
└──────────────────┴─────────────────────────────────────────────────┘

MERN App Standard Setup:
  example.com     → Alias → CloudFront (React SPA)
  api.example.com → Alias → ALB (Express API)
  cdn.example.com → Alias → CloudFront (S3 assets)

Why Alias (not CNAME):
  - Alias works at zone apex (example.com) — CNAME cannot
  - Alias is free for AWS resources; CNAME charges DNS query fees
  - Alias supports Route 53 health checks on ALB targets
```

---

## 6. Security Group Layering — Deny by Default

```
              Internet
                 │
    ┌────────────┼────────────────────┐
    │   ALB Security Group            │
    │   ALLOW IN:  80, 443 from 0/0   │
    │   ALLOW OUT: all                │
    └────────────┼────────────────────┘
                 │ port 5000 only
    ┌────────────┼────────────────────┐
    │   App Security Group            │
    │   ALLOW IN:  5000 from ALB SG   │  ← Source is SG, not CIDR
    │   ALLOW OUT: all                │
    └────────────┼────────────────────┘
                 │ port 5432 only
    ┌────────────┼────────────────────┐
    │   DB Security Group             │
    │   ALLOW IN:  5432 from App SG   │
    │   No egress needed (RDS)        │
    └────────────────────────────────-┘

Rule: Security group sources should reference other security groups,
NOT CIDR blocks, wherever possible. This ensures new app instances
automatically gain DB access without rule updates.
```

---

## 7. Network ACL vs Security Group

```
┌─────────────────────────┬──────────────────────────────────────┐
│ Feature                 │ Security Group    │ Network ACL        │
├─────────────────────────┼───────────────────┼────────────────────┤
│ Level                   │ Instance          │ Subnet             │
│ State                   │ Stateful          │ Stateless          │
│ Rules                   │ Allow only        │ Allow + Deny       │
│ Evaluation              │ All rules         │ Ordered (# lowest) │
│ Default behavior        │ Deny all in       │ Allow all (default)│
│ Use case                │ Normal app rules  │ Block IP ranges    │
└─────────────────────────┴───────────────────┴────────────────────┘

In practice: Use Security Groups for all application rules.
Use Network ACLs only for emergency IP blocking or compliance.
```
