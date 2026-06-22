# Module 08: Networking — VPC & Route 53 — Theory

## Section 1: VPC

**VPC (Virtual Private Cloud)** is your isolated private network in AWS. Every resource you launch (EC2, RDS, Lambda, ECS) lives inside a VPC.

**Why VPC matters:**
- Without VPC: AWS resources are exposed on public internet by default
- With VPC: Complete control over network topology, routing, and isolation
- Core security layer — database should NEVER be reachable from internet

### VPC Key Components

**CIDR Block:** The IP range for your VPC (e.g., `10.0.0.0/16` = 65,536 IP addresses)

**Subnets:** Subdivisions of your VPC, tied to a specific AZ.
- **Public Subnet:** Has route to Internet Gateway. Resources CAN get public IPs.
- **Private Subnet:** No route to Internet Gateway. Resources cannot be reached from internet.

```
VPC: 10.0.0.0/16
├── Public Subnet 10.0.1.0/24 (AZ: us-east-1a)  ← ALB, NAT Gateway, Bastion
├── Public Subnet 10.0.2.0/24 (AZ: us-east-1b)  ← ALB (multi-AZ)
├── Private Subnet 10.0.3.0/24 (AZ: us-east-1a) ← EC2, ECS
├── Private Subnet 10.0.4.0/24 (AZ: us-east-1b) ← EC2, ECS
├── DB Subnet 10.0.5.0/24 (AZ: us-east-1a)       ← RDS
└── DB Subnet 10.0.6.0/24 (AZ: us-east-1b)       ← RDS Multi-AZ
```

**Internet Gateway (IGW):** Allows public subnets to communicate with the internet.

**NAT Gateway:** Allows private subnet resources (EC2, ECS) to reach the internet (for npm install, AWS APIs) WITHOUT being reachable from the internet. Costs $0.045/hour (~$32/month).

**Route Tables:** Define where network traffic goes.
```
Public Subnet Route Table:
  10.0.0.0/16 → local
  0.0.0.0/0   → Internet Gateway

Private Subnet Route Table:
  10.0.0.0/16 → local
  0.0.0.0/0   → NAT Gateway (to reach internet, but not reachable from it)
```

---

## Production MERN Architecture in VPC

```
Internet
    │
    ▼
Internet Gateway
    │
    ▼ (Port 80/443)
Application Load Balancer ←── in Public Subnets (AZ-a, AZ-b)
    │
    ▼ (Port 3000, from ALB security group only)
EC2 / ECS Fargate ←────────── in Private Subnets
    │             │
    │             └── NAT Gateway → Internet (for outbound only)
    ▼ (Port 5432/27017, from EC2 security group only)
RDS / DynamoDB ←─────────────── in DB Subnets / VPC Endpoints
```

---

## Section 2: Route 53

**Route 53** is AWS's DNS service. It maps domain names to IP addresses.

### Record Types for MERN Apps

| Record | Use | Example |
|--------|-----|---------|
| A | Domain → IPv4 | `api.myapp.com` → `54.234.x.x` |
| ALIAS | Domain → AWS resource | `myapp.com` → CloudFront domain |
| CNAME | Subdomain → another domain | `www.myapp.com` → `myapp.com` |
| MX | Mail server | Email routing |
| TXT | Verification | SPF, DKIM, ACM validation |

### ALIAS vs CNAME

**ALIAS records** are AWS-specific — they resolve to AWS resources (CloudFront, ALB, S3 website) and are free (unlike CNAME queries which cost). Use ALIAS for your root domain (`myapp.com` → CloudFront).

**CNAME** works for subdomains only (`www.myapp.com`).

### Health Checks & Failover

Route 53 can check if your API is healthy and automatically failover to a backup region:

```
Primary: api.myapp.com → us-east-1 ALB (health check: /health)
    │
    ├── If healthy: Route 100% to us-east-1
    └── If unhealthy: Automatic failover to us-west-2 ALB
```

### Typical MERN DNS Setup

```
Route 53 Hosted Zone: myapp.com

Records:
myapp.com         ALIAS → CloudFront distribution (React app)
www.myapp.com     CNAME → myapp.com
api.myapp.com     ALIAS → Application Load Balancer
staging.myapp.com ALIAS → Staging environment ALB
```
