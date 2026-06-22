# Module 08: VPC & Route 53 — Exercises

## Exercise 1: Inspect Your VPC

1. List all subnets in your default VPC with their AZ and CIDR
2. Identify which subnets are public (auto-assign public IP = true)
3. Find the Internet Gateway attached to your VPC
4. Inspect the main route table — what is the default route target?

---

## Exercise 2: Create a 3-Tier VPC

Using CLI or Terraform, create:
- 1 VPC: 10.0.0.0/16
- 2 public subnets (10.0.1.0/24, 10.0.2.0/24) in different AZs
- 2 private subnets (10.0.10.0/24, 10.0.11.0/24)
- 2 database subnets (10.0.20.0/24, 10.0.21.0/24)
- Internet Gateway
- NAT Gateway in a public subnet
- Route tables for each tier

Verify: from an EC2 in a private subnet, can you curl google.com? (Should work via NAT)

---

## Exercise 3: Create Security Groups

Create these 3 security groups and configure rules to enforce the principle of least privilege:
- `alb-sg`: allows 80 and 443 from 0.0.0.0/0
- `app-sg`: allows port 5000 from `alb-sg` only (not from internet)
- `db-sg`: allows port 5432 from `app-sg` only

Test: from an EC2 in the app tier, connect to RDS in the db tier. Then verify you cannot connect to RDS directly from your laptop.

---

## Exercise 4: Route 53 Health Check

1. Deploy your Express API to EC2 with a `/api/health` endpoint
2. Create a Route 53 health check that polls this endpoint every 30 seconds
3. Create a DNS record with health check routing
4. Stop the Express server and observe the health check fail
5. Restart and observe recovery

---

## Exercise 5: VPC Endpoints

1. Create an S3 Gateway Endpoint for your VPC
2. Associate it with your private route table
3. From an EC2 in the private subnet (no NAT), test:
   ```bash
   aws s3 ls s3://your-bucket  # Should work via endpoint
   curl google.com              # Should fail (no NAT or IGW)
   ```
4. Verify in CloudTrail that the S3 request came from the VPC endpoint

---

## Exercise 6: Implement Health Endpoint in Express

Implement a `GET /api/health` route that:
- Returns 200 with `{"status": "healthy", "services": {"mongodb": "ok"}}` when healthy
- Returns 503 when MongoDB is disconnected
- Includes uptime, region, and instance ID
- Is accessible without authentication (Route 53 health checks don't send auth headers)
