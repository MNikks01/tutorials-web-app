# Module 02: Architecture Diagrams

## Diagram 1: Single EC2 Instance Deployment (Basic)

```
BASIC MERN BACKEND DEPLOYMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

                    ┌─────────────────────────────┐
                    │      AWS Region us-east-1   │
                    │                             │
  Internet          │  ┌──────────────────────┐   │
  Users ──────────▶ │  │   Security Group     │   │
                    │  │                      │   │
  api.myapp.com     │  │  EC2: t3.small       │   │
  (Elastic IP or    │  │  Ubuntu 22.04        │   │
   Route 53)        │  │                      │   │
                    │  │  ┌────────────────┐  │   │
                    │  │  │ Nginx :80/:443 │  │   │
                    │  │  └───────┬────────┘  │   │
                    │  │          │            │   │
                    │  │  ┌───────▼────────┐  │   │
                    │  │  │ PM2 → Node.js  │  │   │
                    │  │  │    :3000       │  │   │
                    │  │  └────────────────┘  │   │
                    │  │                      │   │
                    │  │  ┌────────────────┐  │   │
                    │  │  │  EBS Volume    │  │   │
                    │  │  │  gp3 30 GB     │  │   │
                    │  │  └────────────────┘  │   │
                    │  └──────────────────────┘   │
                    │            │                 │
                    └────────────┼─────────────────┘
                                 │ (internet, outbound)
                                 ▼
                    ┌────────────────────────────┐
                    │  MongoDB Atlas             │
                    │  (Managed Cloud Service)   │
                    └────────────────────────────┘

Security Group Rules:
  Inbound:  22 (SSH) → Your IP, 80 (HTTP) → 0.0.0.0/0, 443 (HTTPS) → 0.0.0.0/0
  Outbound: All traffic allowed
```

---

## Diagram 2: High-Availability EC2 Setup (Production)

```
PRODUCTION MULTI-AZ EC2 DEPLOYMENT
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

                         Internet
                             │
                    ┌────────▼────────┐
                    │   Route 53      │
                    │  api.myapp.com  │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  Application    │
                    │  Load Balancer  │
                    │  (ALB)          │
                    └────────┬────────┘
                    ┌────────┴────────┐
                    │                 │
          ┌─────────▼──────┐ ┌────────▼──────────┐
          │  AZ: us-east-1a│ │  AZ: us-east-1b   │
          │                │ │                   │
          │  EC2 t3.small  │ │  EC2 t3.small     │
          │  Nginx + PM2   │ │  Nginx + PM2      │
          │  Node.js :3000 │ │  Node.js :3000    │
          └────────────────┘ └───────────────────┘
                    │                 │
                    └────────┬────────┘
                             │
                    ┌────────▼────────┐
                    │  RDS PostgreSQL │
                    │  Multi-AZ       │
                    │  (or Atlas)     │
                    └─────────────────┘

Auto Scaling Group:
  Min: 2 instances (one per AZ)
  Max: 10 instances
  Scale up: CPU > 70% for 5 minutes
  Scale down: CPU < 30% for 15 minutes
```

---

## Diagram 3: Security Group Layering

```
SECURITY GROUP ARCHITECTURE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Internet (0.0.0.0/0)
       │
       ▼
  ┌─────────────────────────────────────────┐
  │  SG: alb-sg                             │
  │  Inbound:  80, 443 from 0.0.0.0/0      │
  │  Outbound: 3000 to ec2-sg              │
  └──────────────┬──────────────────────────┘
                 │
                 ▼
  ┌─────────────────────────────────────────┐
  │  SG: ec2-sg                             │
  │  Inbound:  3000 FROM alb-sg ONLY       │  ← Never from internet
  │            22 FROM your-IP ONLY        │
  │  Outbound: 5432/27017 to rds-sg        │
  └──────────────┬──────────────────────────┘
                 │
                 ▼
  ┌─────────────────────────────────────────┐
  │  SG: rds-sg                             │
  │  Inbound:  5432 FROM ec2-sg ONLY       │  ← Never from internet
  │  Outbound: None required               │
  └─────────────────────────────────────────┘

Key principle: Each layer only accepts traffic from the previous layer.
The database is NEVER accessible from the internet.
```

---

## Diagram 4: Nginx + PM2 + Node.js Internal Architecture

```
INSIDE THE EC2 INSTANCE
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  Internet Request: GET api.myapp.com/api/users

  Port 443 ──▶ Nginx
                │
                │  Reverse Proxy
                │  ssl_certificate /etc/ssl/...
                │  proxy_pass http://localhost:3000
                │
                ▼
  Port 3000 ──▶ PM2 Cluster Manager
                ├── Node.js Process 1 (CPU 0)
                ├── Node.js Process 2 (CPU 1)
                └── (auto-restarts on crash)
                         │
                         ▼
                    Express.js App
                    ├── Routes
                    ├── Middleware
                    ├── Controllers
                    └── MongoDB Client
                              │
                              ▼ (outbound :27017 or :5432)
                         Database

PM2 Benefits:
  - Restart on crash
  - Cluster mode (max CPU usage)
  - Log rotation
  - Zero-downtime reload
  - Start on boot
```

---

## Diagram 5: EC2 Deployment Process Flow

```
DEPLOYMENT PIPELINE (Manual/SSH)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Developer Machine              EC2 Instance
      │                             │
      │  git push origin main       │
      │─────────────────────────────▶ GitHub
      │                             │
      │  ssh ec2-user@IP            │
      │────────────────────────────▶│
      │                             │
      │                    cd /var/www/app
      │                    git pull origin main
      │                    npm install --production
      │                    pm2 reload all
      │                             │
      │  ◀────────────────────────── Deployment complete
      │

OR with GitHub Actions (Module 11 — CI/CD):

Developer Machine
      │
      │  git push origin main
      │─────────────────────▶ GitHub Actions
                                    │
                              Run tests
                                    │
                              SSH to EC2 via secret
                                    │
                              git pull + pm2 reload
                                    │
                              ✅ Deployment complete
```

---

## Diagram 6: Cost Architecture for EC2

```
COST BREAKDOWN: Node.js API on EC2
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

  ┌──────────────────────────────────────────────────────┐
  │  DEVELOPMENT SETUP (~$0-8/month)                     │
  │  t3.micro (free tier 12 months)                      │
  │  EBS 20GB gp3 ($1.60/month)                          │
  │  Elastic IP (free while attached)                    │
  └──────────────────────────────────────────────────────┘

  ┌──────────────────────────────────────────────────────┐
  │  PRODUCTION SETUP (~$45-80/month)                    │
  │  t3.small ($15.18/month)                             │
  │  EBS 30GB gp3 ($2.40/month)                          │
  │  Elastic IP (free while attached)                    │
  │  Data Transfer Out 50GB ($4.50/month)                │
  │  MongoDB Atlas M10 ($57/month)                       │
  │                               Total: ~$79/month      │
  └──────────────────────────────────────────────────────┘

  ┌──────────────────────────────────────────────────────┐
  │  PRODUCTION + HA SETUP (~$130-180/month)             │
  │  2x t3.small ($30.36/month)                          │
  │  ALB ($16.20/month)                                  │
  │  EBS 2x30GB gp3 ($4.80/month)                        │
  │  Data Transfer Out 50GB ($4.50/month)                │
  │  MongoDB Atlas M10 ($57/month)                       │
  │                               Total: ~$113/month     │
  └──────────────────────────────────────────────────────┘
```
