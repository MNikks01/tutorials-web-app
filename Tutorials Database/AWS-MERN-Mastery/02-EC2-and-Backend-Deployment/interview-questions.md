# Module 02: Interview Questions — EC2 & Backend Deployment

## Beginner

### Q1: What is the difference between stopping and terminating an EC2 instance?

**Answer:** Stopping an EC2 instance is like shutting down your computer — the EBS volume (disk) persists, and you stop paying for compute hours (but still pay for EBS storage). Restarting restores the instance. Terminating is permanent deletion — the instance and its root EBS volume are deleted (unless you set "Delete on Termination" to false). Any data on instance store (ephemeral storage) is also lost on termination.

### Q2: What is a Security Group and how does it differ from a Network ACL?

**Answer:** A Security Group is a stateful virtual firewall at the instance level. "Stateful" means if you allow inbound traffic from a source, the response is automatically allowed outbound without needing an explicit outbound rule. NACLs (Network ACLs) are stateless and operate at the subnet level — you must explicitly allow both inbound and outbound traffic. Security Groups are applied per instance; NACLs apply to all instances in a subnet. For most MERN developers, Security Groups are sufficient and NACLs are only needed for advanced subnet-level filtering.

### Q3: Why do you use Nginx in front of Node.js instead of exposing Node.js directly?

**Answer:** Several reasons: (1) **SSL termination** — Nginx handles HTTPS so Node.js only deals with HTTP internally; (2) **Security** — hides Node.js port 3000 from the internet; (3) **Static files** — Nginx serves static assets much faster than Node.js; (4) **Load balancing** — can distribute across multiple Node.js instances on one server; (5) **Rate limiting** — Nginx can throttle requests before they hit Node.js; (6) **Compression** — gzip at the Nginx level; (7) **Connection handling** — Nginx handles slow clients better than Node.js.

---

## Intermediate

### Q4: What is PM2 cluster mode and how does it help a Node.js application?

**Answer:** Node.js is single-threaded, meaning a single process can only use one CPU core. PM2 cluster mode spawns multiple Node.js processes (workers) — one per CPU core — and distributes incoming requests among them using round-robin load balancing. On a 4-core server, cluster mode gives you 4x the throughput. PM2 manages inter-process communication and ensures if one worker crashes, others continue serving traffic while PM2 restarts the crashed one.

### Q5: How does an EC2 instance access AWS services (like S3) without storing credentials?

**Answer:** Through IAM Roles and the EC2 Instance Metadata Service (IMDS). When you attach an IAM Role to an EC2 instance via an Instance Profile, the EC2 instance can request temporary credentials from the metadata endpoint at `169.254.169.254`. The AWS SDK does this automatically — it queries IMDS for credentials, uses them to sign API requests, and refreshes them before they expire (every ~1 hour). No access keys are stored anywhere on the instance. This is the "Instance Metadata + IAM Role" credential provider in the AWS SDK credential chain.

### Q6: What is the difference between gp2 and gp3 EBS volumes?

**Answer:** Both are SSD-based but gp3 is the newer and better option: gp3 costs 20% less than gp2, provides a baseline of 3,000 IOPS (vs. gp2's variable IOPS tied to volume size), and allows independent scaling of IOPS and throughput without paying per GB. gp2 scales IOPS automatically with storage size (3 IOPS per GB, max 16,000), while gp3 gives you 3,000 IOPS regardless of size. Always choose gp3 for new deployments.

---

## Advanced

### Q7: Explain how you would achieve zero-downtime deployments on EC2 with PM2.

**Answer:** PM2 provides `pm2 reload` which performs a graceful restart — it starts new worker processes, waits until they're ready (listening on the port), then gracefully shuts down the old ones. This ensures no requests are dropped. The key requirements are: (1) your Node.js app must implement `SIGTERM` handling to finish in-flight requests before shutting down; (2) PM2's `wait_ready` and `listen_timeout` options must be configured; (3) your health check endpoint must return 200 before PM2 marks a new worker as ready. For true zero-downtime with multiple instances, put an ALB in front — deploy to instances one at a time (rolling deployment) or use Blue/Green deployment.

### Q8: Your Node.js API on EC2 is getting high latency. Walk me through your debugging approach.

**Answer:** Systematic approach: (1) **Check EC2 metrics** — CloudWatch CPU, network I/O, disk I/O. High CPU might mean Node.js blocking the event loop. (2) **Check PM2 logs** — `pm2 logs` for errors or slow operations. (3) **Check Nginx logs** — `/var/log/nginx/access.log` for slow responses, upstream timeouts. (4) **Profile the application** — use `--inspect` flag with Chrome DevTools or clinic.js to find event loop blocks. (5) **Check database** — is MongoDB/RDS the bottleneck? Run `db.currentOp()` to see slow queries. (6) **Check memory** — `pm2 show` for heap usage; `pm2 restart` if memory leak suspected. (7) **Network** — is data transfer to/from S3 or external APIs slow? (8) **Solution paths**: scale vertically (larger instance), scale horizontally (add instances behind ALB), add caching (Redis/ElastiCache), optimize database queries.

### Q9: How would you architect an auto-scaling EC2 setup for a MERN API?

**Answer:** The components: (1) **Launch Template** — defines instance type, AMI, IAM role, security groups, user data. (2) **Auto Scaling Group (ASG)** — manages fleet of EC2 instances across multiple AZs, with min/max/desired counts. (3) **Application Load Balancer (ALB)** — routes traffic to healthy instances, health checks each instance. (4) **Target Tracking Scaling Policy** — automatically add/remove instances based on CPU (target 60%) or request count. (5) **ALB Target Group** — the logical group of instances the ALB routes to. The ASG registers/deregisters instances as they scale. Critical: instances must be stateless (session data in Redis, not local memory) and your AMI must boot quickly (pre-baked with app installed). Deployment strategy: create new AMI, update Launch Template, trigger instance refresh — ASG replaces old instances with new ones gradually.

---

## Common Trick Questions

**Q: "Can I change the instance type of a running EC2 instance?"**
Answer: Not while running. You must stop it, change the type, then start it. The public IP will change (unless Elastic IP is attached).

**Q: "If your EC2 instance stops, do you lose your data?"**
Answer: Data on the EBS root volume persists through stop/start cycles. Data on instance store (if any) is lost on stop. If the instance is terminated and "Delete on Termination" is true for the EBS volume, that data is also lost. Always take EBS snapshots before risky operations.

**Q: "Port 3000 is the port my Node.js uses. Should I open it in the Security Group?"**
Answer: No. Port 3000 should only be accessible internally (from Nginx on the same server, or from the security group itself in a multi-instance setup). Expose only ports 80 and 443 to the internet. Nginx reverse proxies to localhost:3000.
