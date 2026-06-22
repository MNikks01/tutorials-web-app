# Module 08: VPC & Route 53 — Interview Questions & Answers

## Q1: What is the difference between a public and private subnet?

A subnet is **public** if it has a route to an Internet Gateway. Any resource in a public subnet with a public IP can receive traffic directly from the internet.

A subnet is **private** if it has NO route to an Internet Gateway. Resources have no public IPs and cannot be reached directly from the internet. They can reach the internet only via a NAT Gateway (outbound only).

**Database subnets** are even more restrictive — they typically have no route to NAT either. DB servers should only communicate within the VPC.

## Q2: What is a NAT Gateway and when do you need it?

A NAT (Network Address Translation) Gateway allows resources in private subnets to initiate outbound connections to the internet (e.g., download npm packages, call external APIs, reach MongoDB Atlas) while remaining unreachable from inbound internet traffic.

You need it when: EC2 instances or ECS tasks in private subnets need internet access. Common reasons: pulling Docker images from DockerHub, calling external payment APIs, npm installs during startup.

Cost: $0.045/hour + $0.045/GB processed. For cost savings: use one NAT Gateway per AZ for HA, or a single NAT in one AZ for cost savings (at the cost of cross-AZ traffic fees during AZ failure).

## Q3: What is the difference between a Security Group and a Network ACL?

**Security Groups:**
- Stateful (return traffic allowed automatically)
- Applied at the instance/ENI level
- Allow rules only (no explicit deny)
- Default: deny all inbound, allow all outbound
- Changes take effect immediately

**Network ACLs (NACLs):**
- Stateless (must explicitly allow return traffic)
- Applied at the subnet level
- Both allow and deny rules
- Evaluated in number order (lowest first)
- Harder to manage (need rules for both directions)

Best practice: use Security Groups for primary access control. Use NACLs only for emergency IP blocks (e.g., blocking a known-bad IP range).

## Q4: What is an Alias record in Route 53 and when should you use it?

An Alias record is Route 53-specific and maps a DNS name to an AWS resource (ALB, CloudFront, S3 website). Unlike CNAME records, Alias records can be used at the zone apex (naked domain, e.g., `myapp.com`) and don't incur query charges when pointing to AWS services.

Use Alias for: root domain → ALB, root domain → CloudFront.
Use CNAME for: subdomain → non-AWS external service.

## Q5: What is a VPC Endpoint and why use one?

A VPC Endpoint allows your VPC resources to communicate with AWS services (S3, DynamoDB, Secrets Manager) without traffic leaving the AWS network (no NAT Gateway, no internet).

**Gateway Endpoints (free):** S3 and DynamoDB. Add a route to the route table — traffic goes directly to the service.

**Interface Endpoints (PrivateLink, ~$0.01/hr/AZ):** Secrets Manager, ECR, STS, etc. Creates an ENI in your subnet with a private IP. Traffic stays within AWS.

Benefits: faster, no bandwidth costs (no NAT processing), more secure (no internet exposure), required for VPC-locked Lambda/ECS to access AWS services.

## Q6: What is Route 53 health check and how does it affect routing?

Route 53 sends HTTP/HTTPS/TCP probes to your endpoints every 10-30 seconds. If an endpoint fails N consecutive checks, it's marked unhealthy.

With **Failover routing**: primary record served when healthy, secondary served when primary fails.
With **Weighted routing**: all healthy records share traffic proportionally.
With **Latency routing**: traffic goes to the region with lowest latency that passes health check.

For MERN apps: use a health check on your Express `/api/health` endpoint. Route 53 will stop sending traffic to unhealthy EC2 instances automatically.
