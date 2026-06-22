# Module 02: EC2 & Backend Deployment — Theory

## Module Overview

**Learning Goals:**
- Understand EC2 instance types and when to use each
- Launch, configure, and connect to an EC2 instance
- Deploy a Node.js API with PM2 and Nginx as reverse proxy
- Connect Node.js to MongoDB (Atlas or self-hosted)
- Use Security Groups as firewalls
- Attach IAM Roles (from Module 01) to EC2 instances

---

## Section 1: What is EC2?

**EC2 (Elastic Compute Cloud)** is AWS's virtual server service. You rent a machine, install your Node.js app on it, and it runs 24/7.

**Why it exists:**
Before EC2, you had to buy physical servers, rack them, wire them, maintain them, and wait weeks for hardware procurement. EC2 gives you a server in 60 seconds that you can resize, snapshot, clone, and destroy on demand.

**When to use EC2 for MERN:**
- You need persistent server processes (PM2-managed Node.js)
- You want full OS-level control
- Running legacy apps that don't fit containers
- Cost-predictable workloads with Reserved Instances
- You need custom system packages or kernel configurations

**When NOT to use EC2:**
- Simple APIs with variable traffic → use Lambda instead
- Short-lived batch jobs → use Lambda or Fargate
- Your team lacks DevOps capacity to manage servers → use Elastic Beanstalk or ECS Fargate
- Stateless microservices → containers (ECS Fargate) are cleaner

---

## Section 2: EC2 Instance Types

AWS has hundreds of instance types. For MERN developers, you'll primarily use:

### T-Series (Burstable — Best for MERN APIs)
| Instance | vCPU | RAM | Network | Cost/month |
|----------|------|-----|---------|------------|
| t3.micro | 2 | 1 GB | Up to 5 Gbps | $7.59 |
| t3.small | 2 | 2 GB | Up to 5 Gbps | $15.18 |
| t3.medium | 2 | 4 GB | Up to 5 Gbps | $30.37 |
| t3.large | 2 | 8 GB | Up to 5 Gbps | $60.74 |

**"Burstable"** means: the instance earns CPU credits when idle and spends them when busy. For a Node.js API with typical bursty traffic patterns (quiet at night, busy during day), this is ideal.

### When to upgrade beyond T-series:
- **m6i** (General Purpose) — Consistent CPU performance needed 24/7
- **c6i** (Compute Optimized) — CPU-intensive: image processing, encoding
- **r6i** (Memory Optimized) — Large in-memory caches, heavy MongoDB

**Rule for MERN developers:** Start with `t3.small` for most Node.js APIs. Monitor CPU and memory with CloudWatch. Upgrade only when consistently hitting limits.

---

## Section 3: Key EC2 Concepts

### 3.1 AMI (Amazon Machine Image)
An AMI is a template that defines the OS and software on your instance. Think of it as a pre-built VM snapshot.

**For Node.js APIs, use:**
- **Amazon Linux 2023** — AWS-optimized, free security updates, best AWS integration
- **Ubuntu 22.04 LTS** — Most familiar to developers, huge community

We'll use **Ubuntu 22.04** in all examples.

### 3.2 Security Groups
A Security Group is a virtual firewall that controls inbound and outbound traffic to your EC2 instance. It's the most important security layer for your server.

**Security Group Rules for a Node.js API:**
```
Inbound Rules:
Port 22   (SSH)     → Your IP only (or AWS SSM — more secure)
Port 80   (HTTP)    → 0.0.0.0/0 (all internet)
Port 443  (HTTPS)   → 0.0.0.0/0 (all internet)
Port 3000 (Node.js) → NEVER expose directly to internet

Outbound Rules:
All traffic → 0.0.0.0/0 (allow all outbound — default)
```

**Critical mistake:** Exposing port 3000 directly to the internet. Always put Nginx in front as a reverse proxy. Internet → Nginx (80/443) → Node.js (3000/localhost only).

### 3.3 Key Pairs
SSH key pairs (public/private key) authenticate your connection to EC2. AWS stores the public key on the instance; you keep the private key (`.pem` file).

**Key pair rules:**
- Download the `.pem` file ONCE — AWS never shows it again
- Store it safely: `~/.ssh/` directory with `chmod 400`
- Never commit to Git
- Create one key pair per project, not one for everything

### 3.4 Elastic IPs
By default, EC2 instances get a new public IP each time they restart. An **Elastic IP** is a static public IP that stays the same.

**Use Elastic IPs when:**
- You need a consistent IP for DNS records or firewall whitelisting
- Running a single-instance setup without a Load Balancer

**Don't use when:**
- Using a Load Balancer (ALB has its own DNS)
- Running multiple instances (route via DNS, not IP)

**Cost:** Free while attached to a running instance. $0.005/hour if not attached (always attach or release).

### 3.5 EBS Volumes
EBS (Elastic Block Store) is the disk attached to your EC2 instance. The root volume is EBS.

**For Node.js APIs:**
- Root volume: 20-30 GB gp3 (SSD)
- gp3 is 20% cheaper than gp2 with better performance — always choose gp3

---

## Section 4: The Deployment Stack

This is the production-grade setup for a Node.js API on EC2:

```
Internet Traffic
       │
       ▼
   Nginx (port 80/443)      ← Reverse proxy, SSL termination
       │
       ▼
   Node.js App (port 3000)  ← Your Express.js API
       │
   managed by PM2           ← Process manager (restart on crash, clustering)
       │
       ▼
   MongoDB (Atlas or EC2)   ← Your database
```

### Why Nginx?
- SSL/TLS termination (HTTPS handling) — Node.js doesn't need to handle SSL
- Serves static files efficiently (if needed)
- Rate limiting and request filtering
- Load balancing between multiple Node.js processes
- Hides your Node.js port from the internet

### Why PM2?
- Restarts Node.js if it crashes
- Runs Node.js as a background daemon (survives SSH disconnect)
- Cluster mode: runs one Node.js process per CPU core
- Log management
- Starts on system boot (`pm2 startup`)

---

## Section 5: MongoDB Options with EC2

### Option A: MongoDB Atlas (Recommended for most MERN apps)
- Managed MongoDB as a service
- Free tier: 512 MB shared cluster
- Pros: No maintenance, automatic backups, global clusters
- Cons: Not inside your VPC (use VPC Peering for production)

### Option B: Self-hosted MongoDB on EC2
- Install MongoDB on a separate EC2 instance
- Full control, cheaper at scale
- Cons: You manage backups, upgrades, security, replication

### Option C: AWS DocumentDB (MongoDB-compatible)
- AWS managed MongoDB-compatible service
- Fully inside your VPC
- Expensive but zero ops overhead
- MERN devs use this when compliance requires data inside AWS

**For this module:** We'll connect to MongoDB Atlas. For production VPC setup, see Module 08.

---

## Section 6: When to Move Beyond EC2

| Situation | Better Choice |
|-----------|---------------|
| Traffic spikes and drops | ECS Fargate + Auto Scaling |
| Zero DevOps bandwidth | AWS App Runner or Elastic Beanstalk |
| Simple REST API functions | Lambda + API Gateway |
| Microservices | ECS Fargate |
| Multi-container app | ECS Fargate or EKS |

EC2 is excellent when you need full control, but it requires manual management. As your team and traffic grow, containers (Module 10) and serverless (Module 09) become more attractive.
