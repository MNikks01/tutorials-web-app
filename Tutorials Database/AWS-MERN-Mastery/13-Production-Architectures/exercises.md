# Module 13 — Production Architectures: Exercises

## Exercise 1: Architecture Selection

You're advising a startup on their AWS architecture. For each scenario below, choose the appropriate architecture tier and justify your answer.

**Scenario A:** A side project with 50 users/day, $0 budget for infrastructure (except what's absolutely necessary), acceptable to have deploy downtime.

**Scenario B:** A B2B SaaS product with 10 paying enterprise customers. Each customer requires their data to be isolated from others. 99.9% uptime is in the contract.

**Scenario C:** An e-commerce site expecting 100–10,000 concurrent users during flash sales. Traffic is unpredictable. Must not lose orders.

**Scenario D:** A healthcare startup that must achieve HIPAA compliance, needs audit logs for all data access, and must ensure EU patient data never leaves the EU region.

---

## Exercise 2: Cost Estimation

Using the AWS Pricing Calculator (calculator.aws), estimate the monthly cost for:

**Architecture A (Startup):**
- 1× EC2 t3.small (24/7)
- 1× RDS db.t3.micro (20GB storage)
- 10GB/month S3 storage
- 100GB/month CloudFront transfer

**Architecture B (HA):**
- 2× EC2 t3.medium (Auto Scaling Group, min 2)
- 1× Application Load Balancer
- 1× RDS db.t3.medium Multi-AZ (100GB storage)
- 1× ElastiCache cache.t3.micro
- 2× NAT Gateways
- 50GB/month S3 + CloudFront

Document your findings in a table and identify the top 2 cost drivers in each.

---

## Exercise 3: Terraform Architecture Upgrade

You have the startup EC2 architecture in Terraform. Write the Terraform changes needed to upgrade to HA:

1. Add a second private subnet in a different AZ
2. Replace the single EC2 with an Auto Scaling Group (min: 2, max: 6)
3. Add an ALB with HTTPS listener and HTTP→HTTPS redirect
4. Change the Route 53 A record to use an ALB Alias instead of the Elastic IP

**Starting configuration:**
```hcl
# Existing (startup)
resource "aws_instance" "app" {
  instance_type = "t3.small"
  subnet_id     = aws_subnet.public.id
}

resource "aws_eip" "app" {
  instance = aws_instance.app.id
}

resource "aws_route53_record" "api" {
  # ... A record pointing to EIP
}
```

Write the additions/replacements needed.

---

## Exercise 4: Multi-Tenant RLS Implementation

Set up PostgreSQL Row-Level Security for a multi-tenant `projects` table.

Requirements:
1. Create a `projects` table with a `tenant_id` UUID column
2. Enable RLS on the table
3. Create a policy that allows access only when `tenant_id` matches the session variable `app.current_tenant_id`
4. Write a Node.js function `tenantQuery(client, sql, params, tenantId)` that sets the session variable and executes the query
5. Test by running queries as different "tenants" — verify they cannot see each other's rows

---

## Exercise 5: Zero-Downtime Deployment Verification

Write a bash script that:
1. Triggers an ECS service update with a new task definition revision
2. Monitors the deployment every 10 seconds
3. Reports when tasks start/stop
4. Confirms the service is stable at the end
5. If deployment fails (circuit breaker triggers), reports the failure reason and exits with code 1

---

## Exercise 6: Architecture Diagram

Draw (as ASCII art or description) the complete network architecture for Architecture 3 (ECS Fargate) including:
- VPC with CIDR blocks for each subnet tier
- Which components go in which subnet
- Security group rules (what talks to what on which port)
- The path a request takes from browser to database and back

---

## Exercise 7: Failover Simulation

For Architecture 2 (HA EC2 + RDS Multi-AZ):

1. How would you test that the Auto Scaling Group replaces a failed instance?
   - Command to simulate instance failure
   - How to verify the ASG launched a replacement

2. How would you test RDS Multi-AZ failover?
   - Command to trigger failover
   - Expected behavior during failover (~60 seconds)
   - How to verify application handles the brief connection interruption

3. What monitoring would you set up to be alerted when a failover occurs?
