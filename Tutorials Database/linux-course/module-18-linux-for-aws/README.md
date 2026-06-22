# Module 18: Linux for AWS

> **Module focus:** Running and managing Linux servers on AWS — EC2 instances/AMIs, IAM roles (vs SSH keys), security groups (vs host firewalls), EBS/EFS storage, and the AWS CLI — connecting every prior module's concepts to the AWS environment.

---

## 1. Introduction

This module connects everything learned so far to AWS, the most common cloud platform for Node.js/MERN deployments. You'll learn how EC2 instances relate to the Linux concepts already covered (boot process, SSH, storage, networking), how IAM roles provide credentials WITHOUT SSH keys or hardcoded secrets, how security groups relate to host firewalls (Module 13), and how to use the AWS CLI from a Linux server.

---

## 2. Why This Topic Matters

- **Most production Node.js/MERN deployments run on AWS** (EC2, ECS, EKS) — this module is directly applicable to real job requirements.
- **"Why shouldn't I put AWS access keys in my `.env` file?"** — IAM roles answer this, extending Module 15's environment variable security discussion.
- **Security groups vs `ufw`/`iptables`** (Module 13) — understanding both layers is a common interview topic and a real production concern.
- **EBS volume management** directly applies Module 14's storage concepts to AWS-specific workflows (resize, snapshots, attach/detach).
- **AWS CLI usage from Linux** — automating infrastructure tasks via shell scripts (Module 09) is core DevOps work.

---

## 3. Theory

### 3.1 EC2 Instance = Linux Server with AWS-Specific Metadata

```mermaid
flowchart TB
    subgraph EC2["EC2 Instance"]
        OS["Linux OS<br/>(Amazon Linux 2023 / Ubuntu)<br/>booted from an AMI"]
        IMDS["Instance Metadata Service<br/>(IMDSv2)<br/>http://169.254.169.254"]
        IAMRole["Attached IAM Role<br/>(temporary credentials<br/>via IMDS)"]
        EBS1["Root EBS volume<br/>(/dev/xvda - the AMI's filesystem)"]
        EBS2["Additional EBS volume<br/>(/dev/xvdf - data)"]
    end
    SG["Security Group<br/>(stateful firewall rules,<br/>attached to ENI)"]
    SG --> EC2
    OS --> IMDS
    OS --> EBS1
    OS --> EBS2
    IMDS --> IAMRole
```

### 3.2 IAM Roles vs Access Keys vs SSH Keys — Three Different Things

| Mechanism | Purpose | Where used |
|---|---|---|
| **SSH key pair** (Module 12) | Authenticate a HUMAN/process to LOG IN to the Linux OS via SSH | `~/.ssh/authorized_keys` on the instance |
| **IAM Role (Instance Profile)** | Grant the EC2 instance ITSELF permissions to call AWS APIs (S3, DynamoDB, etc.) WITHOUT storing credentials | Attached to the instance; AWS CLI/SDKs auto-retrieve temporary credentials via IMDS |
| **IAM User Access Keys** | Long-lived credentials for a human/application to call AWS APIs | Should generally be AVOIDED on EC2 in favor of IAM Roles |

```mermaid
flowchart LR
    A["Application code calls<br/>AWS SDK: s3.getObject(...)"] --> B{"How does SDK<br/>get credentials?"}
    B -->|"BAD: hardcoded in .env"| C["AWS_ACCESS_KEY_ID=...<br/>AWS_SECRET_ACCESS_KEY=...<br/>(long-lived, leak risk)"]
    B -->|"GOOD: IAM Role"| D["SDK auto-fetches TEMPORARY<br/>credentials from<br/>http://169.254.169.254/latest/meta-data/<br/>iam/security-credentials/"]
    D --> E["Credentials auto-rotate,<br/>never stored on disk,<br/>scoped to role's permissions"]
```

### 3.3 Security Groups vs Host Firewall (extends Module 13)

```mermaid
flowchart TB
    Internet["Internet"] --> SG["Security Group<br/>(AWS-level, stateful)<br/>- Allow 443 from 0.0.0.0/0<br/>- Allow 22 from office IP only"]
    SG --> UFW["ufw/iptables<br/>(OS-level, Module 13)<br/>- Allow 443<br/>- Allow 22<br/>- Default deny"]
    UFW --> App["Application<br/>(Node.js on 127.0.0.1:3000,<br/>nginx on 443)"]

    Note["Both layers should be configured -<br/>defense in depth (Module 13)"]
```

Key difference: Security Groups are STATEFUL (return traffic automatically allowed) and operate BEFORE traffic reaches the instance — they can't be bypassed even if the OS firewall is misconfigured. But relying on Security Groups ALONE means a misconfiguration (e.g., overly broad rule) has no second layer of defense.

---

## 4. Internal Working

### 4.1 Instance Metadata Service (IMDS) and IAM Role Credential Retrieval

```mermaid
sequenceDiagram
    participant App as Application (Node.js, AWS SDK)
    participant IMDS as Instance Metadata Service<br/>(169.254.169.254)
    participant STS as AWS STS (behind the scenes)
    participant S3

    App->>IMDS: GET /latest/api/token (IMDSv2 - get session token)
    IMDS-->>App: Token (TTL-limited)
    App->>IMDS: GET /latest/meta-data/iam/security-credentials/<role-name><br/>(with token header)
    IMDS-->>App: Temporary AccessKeyId, SecretAccessKey,<br/>SessionToken (auto-rotated, ~hours TTL)
    App->>S3: GetObject (signed with temp credentials)
    S3-->>App: Object data
```

This is WHY you should never see `AWS_ACCESS_KEY_ID` in a `.env` file on an EC2 instance with a properly configured IAM role — the SDK retrieves credentials automatically and transparently.

### 4.2 EC2 Boot Process and User Data (extends Module 02 boot process)

```mermaid
flowchart TD
    A["EC2 instance launched<br/>from AMI"] --> B["Hypervisor boots VM"]
    B --> C["Linux kernel boots<br/>(Module 02: bootloader -> kernel -> init)"]
    C --> D["systemd starts (Module 10)"]
    D --> E["cloud-init service runs"]
    E --> F["Reads User Data script<br/>(provided at launch)"]
    F --> G["Executes User Data as root<br/>(e.g., install packages,<br/>start application)"]
    G --> H["SSH daemon ready,<br/>instance status checks pass"]
```

**User Data** is a script (often bash, Module 09) that runs ONCE on first boot — commonly used to install dependencies, pull application code, and start services. This is "infrastructure as code" applied to instance initialization.

### 4.3 EBS Volume Attach/Detach (extends Module 14)

```mermaid
sequenceDiagram
    participant Admin
    participant AWS as AWS API
    participant EC2 as EC2 Instance (Linux)

    Admin->>AWS: aws ec2 attach-volume --volume-id vol-xxx --instance-id i-xxx --device /dev/sdf
    AWS->>EC2: Volume appears as block device<br/>(often /dev/nvme1n1 on Nitro instances)
    Admin->>EC2: lsblk (confirm device)
    Admin->>EC2: mkfs.ext4 (if new) / mount (Module 14)
    Note over EC2: Filesystem now accessible at mount point
```

---

## 5. Visual Diagrams

### 5.1 Typical 3-Tier Web App on AWS (Node.js + MongoDB)

```mermaid
flowchart TB
    Internet["Internet"] --> ALB["Application Load Balancer<br/>(SSL termination)"]
    ALB --> SG1["Security Group: web-sg<br/>(allow 443 from ALB)"]
    SG1 --> EC2A["EC2 Instance A<br/>(nginx + Node.js, Module 15)"]
    SG1 --> EC2B["EC2 Instance B<br/>(nginx + Node.js)"]
    EC2A & EC2B --> SG2["Security Group: db-sg<br/>(allow 27017 from web-sg ONLY)"]
    SG2 --> DocDB["MongoDB<br/>(EC2 instance or<br/>DocumentDB)"]
    EC2A & EC2B -.->|"IAM Role"| S3["S3 bucket<br/>(file uploads)"]
    DocDB --> EBS["EBS volume<br/>(data, Module 14)"]
```

### 5.2 EC2 Troubleshooting Decision Tree

```mermaid
flowchart TD
    A["Can't SSH to EC2 instance"] --> B{"Check Security Group:<br/>port 22 allowed from your IP?"}
    B -->|No| C["Add inbound rule for port 22<br/>from your IP/CIDR"]
    B -->|Yes| D{"Check instance status checks<br/>in EC2 console - both passed?"}
    D -->|No| E["Instance may be unhealthy -<br/>check system log<br/>(Get System Log in console)"]
    D -->|Yes| F{"Check route table /<br/>Internet Gateway / public IP"}
    F -->|Misconfigured| G["Fix VPC networking"]
    F -->|OK| H["Check host firewall (ufw)<br/>via EC2 Instance Connect /<br/>Session Manager (Module 13)"]
```

---

## 6. Detailed Explanations

### 6.1 AWS CLI Basics from a Linux Server

```bash
# Install AWS CLI v2
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install

# Verify
aws --version

# If running on EC2 with an IAM role attached, NO 'aws configure' needed -
# credentials are automatically retrieved from IMDS
aws sts get-caller-identity
# Shows the IAM role's identity - confirms credentials are working

# Common commands
aws s3 ls s3://my-bucket/
aws s3 cp file.txt s3://my-bucket/
aws ec2 describe-instances --instance-ids i-0123456789abcdef0
aws ec2 describe-volumes --filters Name=attachment.instance-id,Values=i-0123456789abcdef0
```

### 6.2 Querying Instance Metadata (IMDSv2)

```bash
# Get a session token (IMDSv2 requires this)
TOKEN=$(curl -X PUT "http://169.254.169.254/latest/api/token" \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")

# Get instance ID
curl -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/instance-id

# Get the IAM role name attached to this instance
curl -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/iam/security-credentials/

# Get availability zone
curl -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/placement/availability-zone
```

### 6.3 Attaching and Mounting an EBS Volume (combines Module 14 + AWS CLI)

```bash
# From your local machine / CI: create and attach a volume
aws ec2 create-volume --availability-zone us-east-1a --size 50 --volume-type gp3
# Returns VolumeId: vol-0abcd1234

aws ec2 attach-volume --volume-id vol-0abcd1234 \
  --instance-id i-0123456789abcdef0 --device /dev/sdf

# On the EC2 instance (SSH in, Module 12)
lsblk
# nvme1n1 appears (Nitro instances rename /dev/sdf -> /dev/nvme1n1)

sudo mkfs.ext4 /dev/nvme1n1
sudo mkdir /data
sudo mount /dev/nvme1n1 /data

# Persist in fstab (Module 14)
echo "UUID=$(sudo blkid -s UUID -o value /dev/nvme1n1) /data ext4 defaults,nofail 0 2" | sudo tee -a /etc/fstab
sudo mount -a
```

### 6.4 EC2 User Data Script Example

```bash
#!/bin/bash
# User Data - runs once at first boot as root
set -euo pipefail

# Update and install dependencies (Module 08)
apt-get update
apt-get install -y nginx nodejs npm git

# Clone and start the application
git clone https://github.com/myorg/myapp.git /opt/myapp
cd /opt/myapp
npm ci --production

# Create systemd service (Module 10)
cat > /etc/systemd/system/myapp.service << 'EOF'
[Unit]
Description=My Node.js App
After=network.target

[Service]
ExecStart=/usr/bin/node /opt/myapp/server.js
Restart=on-failure
User=ubuntu
EnvironmentFile=/opt/myapp/.env

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now myapp
```

---

## 7. Command Syntax

```bash
aws CONFIGURE / [SERVICE] [OPERATION] [OPTIONS]
aws sts get-caller-identity
aws ec2 describe-instances / attach-volume / create-volume
aws s3 ls / cp / sync
curl -H "X-aws-ec2-metadata-token: TOKEN" http://169.254.169.254/latest/meta-data/...
```

---

## 8. Command Breakdown

### `aws sts get-caller-identity`

| What it does | Shows the identity (IAM role/user) currently authenticated as |
|---|---|
| **Syntax** | `aws sts get-caller-identity` |
| **Examples** | Run on an EC2 instance to confirm which IAM role is attached and active |
| **Production use case** | First command when debugging "AccessDenied" errors — confirms WHICH identity the AWS CLI/SDK is actually using (could be an IAM role, an IAM user via `~/.aws/credentials`, or environment variables — precedence matters) |
| **Troubleshooting** | "Unable to locate credentials" — no IAM role attached AND no `~/.aws/credentials`/env vars configured |

### `aws s3 sync`

| What it does | Synchronizes a local directory with an S3 bucket (like `rsync`, Module 12) |
|---|---|
| **Syntax** | `aws s3 sync SOURCE DESTINATION [--delete]` |
| **Examples** | `aws s3 sync ./dist s3://my-bucket/app/ --delete` (deploy static frontend assets) |
| **Production use case** | Deploying static frontend builds (React/Vue) to S3 for static hosting (often paired with CloudFront CDN) |

### `aws ec2 describe-instances`

| What it does | Returns detailed information about EC2 instances |
|---|---|
| **Syntax** | `aws ec2 describe-instances [--instance-ids ID] [--filters ...]` |
| **Examples** | `aws ec2 describe-instances --filters "Name=tag:Environment,Values=production" --query 'Reservations[].Instances[].PublicIpAddress'` |
| **Production use case** | Scripting infrastructure inventory — e.g., a deployment script that finds all production instance IPs to deploy to |

### Instance Metadata Service (curl-based)

| What it does | Retrieves instance-specific information and IAM role credentials from within the instance |
|---|---|
| **Syntax** | `curl -H "X-aws-ec2-metadata-token: TOKEN" http://169.254.169.254/latest/meta-data/PATH` |
| **Examples** | `.../meta-data/instance-id`, `.../meta-data/local-ipv4`, `.../meta-data/iam/security-credentials/ROLE_NAME` |
| **Production use case** | Application code or scripts that need to know "what instance am I" (e.g., for self-registration with a service discovery system) |
| **Security Considerations** | IMDSv2 (token-based) prevents SSRF attacks from retrieving credentials via simple GET requests (a major security improvement over IMDSv1) — ensure `HttpTokens: required` is set on instances |

---

## 9. Real-World Examples

```bash
# Deployment script: deploy to all production EC2 instances by tag
#!/bin/bash
set -euo pipefail

INSTANCE_IPS=$(aws ec2 describe-instances \
  --filters "Name=tag:Environment,Values=production" "Name=instance-state-name,Values=running" \
  --query 'Reservations[].Instances[].PrivateIpAddress' \
  --output text)

for IP in $INSTANCE_IPS; do
  echo "Deploying to $IP..."
  ssh -o StrictHostKeyChecking=no deploy@$IP << 'EOF'
    cd /opt/myapp
    git pull origin main
    npm ci --production
    pm2 reload ecosystem.config.js --env production
EOF
done

# Verify IAM role permissions before relying on them in app code
aws sts get-caller-identity
aws s3 ls s3://my-app-uploads/ --summarize

# Investigate "disk full" on an EC2 instance with attached EBS (Module 14)
df -h
aws ec2 describe-volumes --filters "Name=attachment.instance-id,Values=$(curl -s -H "X-aws-ec2-metadata-token: $TOKEN" http://169.254.169.254/latest/meta-data/instance-id)"
# Identify volume, modify size in AWS, then growpart + resize2fs (Module 14)
```

---

## 10. Production Use Cases

1. **IAM roles for EC2**: applications access S3/DynamoDB/SQS without ANY hardcoded credentials — the standard, secure pattern.
2. **Auto Scaling Groups + User Data**: new instances launch with a User Data script that bootstraps the application — combines Module 02 (boot), Module 09 (bash), Module 10 (systemd).
3. **EBS snapshots for backups**: scheduled snapshots of database EBS volumes for disaster recovery (extends Module 14).
4. **Security Groups as the first line of defense**: combined with host-level `ufw`/`fail2ban` (Module 13) for defense in depth.
5. **Golden AMIs**: pre-baked AMIs with hardening (Module 13), monitoring agents, and application dependencies pre-installed — faster, more consistent instance launches than running everything via User Data.

---

## 11. Common Mistakes

1. **Hardcoding AWS access keys in `.env` files** on EC2 instances — should use IAM roles instead; hardcoded keys don't rotate and risk leaking via git/logs.
2. **Overly permissive Security Groups** (`0.0.0.0/0` for SSH/database ports) — should restrict to specific IPs/VPC CIDR ranges.
3. **Forgetting that Security Groups are STATEFUL** — only need to configure INBOUND rules for most cases; outbound responses are automatically allowed.
4. **Not using IMDSv2** (`HttpTokens: required`) — IMDSv1 is vulnerable to SSRF attacks that can extract IAM role credentials.
5. **Treating EC2 instances as "pets"** (manually configured, irreplaceable) instead of "cattle" (replaceable, defined via User Data/AMI/Infrastructure as Code) — makes scaling and recovery difficult.
6. **Not tagging resources** — makes scripting/automation (like the deployment example above) and cost tracking difficult.

---

## 12. Best Practices

- Always use IAM roles (instance profiles) for EC2 instances needing AWS API access — never hardcode access keys.
- Enforce IMDSv2 on all instances.
- Apply least-privilege IAM policies — grant only the specific actions/resources needed (e.g., `s3:GetObject` on a specific bucket, not `s3:*` on `*`).
- Use Security Groups as the first layer, host firewalls (`ufw`, Module 13) as the second.
- Use User Data + AMIs (or configuration management tools) for reproducible instance setup — avoid manual "pet" configuration.
- Tag all resources consistently (Environment, Project, Owner) for automation and cost tracking.
- Use Systems Manager Session Manager as an alternative/supplement to SSH — no need to manage SSH keys or open port 22 at all.

---

## 13. Security Considerations

- **IAM least privilege**: scope IAM role policies tightly — an overly broad role attached to a public-facing instance is a major risk if the instance is compromised.
- **IMDSv2 enforcement**: prevents credential theft via SSRF vulnerabilities in web applications.
- **EBS encryption**: enable encryption at rest for all volumes containing sensitive data (often enabled by default at the account level).
- **Security Group auditing**: regularly review for overly permissive rules (`0.0.0.0/0` on sensitive ports) — tools like AWS Config/Security Hub can automate this.
- **Secrets Manager / Parameter Store**: for application secrets (database passwords, API keys) — retrieved at runtime via the IAM role, with automatic rotation support, instead of files on disk.
- **VPC design**: place databases and internal services in PRIVATE subnets (no direct internet route), with bastion hosts/NAT gateways/Session Manager for access (Module 12).

---

## 14. Hands-on Labs

> **Note**: These labs use AWS resources that may incur small costs. Use the AWS Free Tier where possible, and remember to terminate/delete resources afterward.

### Lab 1 (Beginner): IMDS and IAM Role Verification

**Objective:** Launch an EC2 instance with an IAM role and verify credential retrieval.

**Steps:**
```bash
# (Assuming an EC2 instance is launched with an IAM role attached,
# e.g., a role with AmazonS3ReadOnlyAccess)

# SSH into the instance (Module 12)
ssh ec2-user@<instance-ip>

# Verify identity
aws sts get-caller-identity
# Should show the role ARN, not an IAM user

# Query IMDS directly (IMDSv2)
TOKEN=$(curl -X PUT "http://169.254.169.254/latest/api/token" \
  -H "X-aws-ec2-metadata-token-ttl-seconds: 21600")
curl -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/iam/security-credentials/
# Shows the role name

curl -H "X-aws-ec2-metadata-token: $TOKEN" \
  http://169.254.169.254/latest/meta-data/iam/security-credentials/<role-name>
# Shows temporary AccessKeyId, SecretAccessKey, Token, Expiration

# Test the role's permissions
aws s3 ls
```

**Expected Output:** `aws sts get-caller-identity` shows an `arn:aws:sts::ACCOUNT:assumed-role/ROLE_NAME/...` identity (not a static IAM user). IMDS returns temporary, time-limited credentials. `aws s3 ls` succeeds if the role has S3 permissions, or returns AccessDenied if not — demonstrating least-privilege enforcement.

---

### Lab 2 (Intermediate): Security Group + Host Firewall Layering

**Objective:** Configure both a Security Group and `ufw` (Module 13), and observe how each independently affects connectivity.

**Steps:**
```bash
# 1. Configure Security Group (via AWS Console or CLI) - allow only port 22 and 80
aws ec2 authorize-security-group-ingress --group-id sg-xxxx \
  --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id sg-xxxx \
  --protocol tcp --port 22 --cidr <your-ip>/32

# 2. On the instance, start a simple web server
python3 -m http.server 80 &

# 3. From your machine, confirm access works (both layers allow it)
curl http://<instance-public-ip>/

# 4. Now configure ufw on the instance to BLOCK port 80 (Module 13)
sudo ufw allow 22/tcp
sudo ufw default deny incoming
sudo ufw enable
sudo ufw deny 80/tcp
sudo ufw reload

# 5. Try again from your machine
curl http://<instance-public-ip>/
# Should now FAIL/timeout - host firewall blocks it even though
# Security Group allows it

# 6. Reverse test: remove port 80 from Security Group, allow in ufw
aws ec2 revoke-security-group-ingress --group-id sg-xxxx \
  --protocol tcp --port 80 --cidr 0.0.0.0/0
sudo ufw allow 80/tcp

# Try again
curl http://<instance-public-ip>/
# Should also FAIL - Security Group blocks it before it reaches the host
```

**Expected Output:** Connectivity requires BOTH the Security Group AND the host firewall to allow the traffic — either one blocking is sufficient to deny access, demonstrating the layered model from Module 13's defense-in-depth diagram.

---

### Lab 3 (Advanced): EBS Volume Resize Workflow

**Objective:** Attach, format, mount, then RESIZE an EBS volume without downtime (full Module 14 + AWS workflow).

**Steps:**
```bash
# 1. Create and attach a 10GB volume
VOLUME_ID=$(aws ec2 create-volume --availability-zone <az> --size 10 --volume-type gp3 \
  --query 'VolumeId' --output text)
sleep 5
aws ec2 attach-volume --volume-id $VOLUME_ID --instance-id <instance-id> --device /dev/sdf

# 2. On the instance
lsblk    # find the new device, e.g., nvme1n1
sudo mkfs.ext4 /dev/nvme1n1
sudo mkdir /data
sudo mount /dev/nvme1n1 /data
df -h /data    # ~10GB

# Add some test data
sudo dd if=/dev/zero of=/data/testfile bs=1M count=500

# 3. Resize the volume to 20GB (LIVE, no detach needed)
aws ec2 modify-volume --volume-id $VOLUME_ID --size 20

# Wait for modification to complete
aws ec2 describe-volumes-modifications --volume-id $VOLUME_ID

# 4. On the instance, extend the filesystem
lsblk    # confirm OS sees 20GB
sudo resize2fs /dev/nvme1n1
df -h /data    # ~20GB - all done LIVE, /data remained mounted throughout

# 5. Cleanup
sudo umount /data
aws ec2 detach-volume --volume-id $VOLUME_ID
aws ec2 delete-volume --volume-id $VOLUME_ID
```

**Expected Output:** `/data` grows from ~10GB to ~20GB without unmounting or any application downtime — demonstrating the live-resize workflow combining AWS API calls and Linux filesystem commands (Module 14).

---

## 15. Mini Assignments

1. Explain why an application running on EC2 should use an IAM role rather than storing AWS access keys in an environment variable, including what happens to the credentials over time.
2. Write the AWS CLI commands to find the public IP addresses of all running EC2 instances tagged `Environment=production`.
3. A security audit finds a Security Group with an inbound rule allowing port 3306 (MySQL) from `0.0.0.0/0`. Explain the risk and the remediation, considering both Security Group and host firewall layers.
4. Research: what is AWS Systems Manager Session Manager, and how does it provide an alternative to traditional SSH access (referencing Module 12/13)?

---

## 16. Quiz Questions

1. **What is the key difference between an IAM Role attached to an EC2 instance and IAM User access keys stored in environment variables?**
   <details><summary>Answer</summary>An IAM Role provides TEMPORARY, automatically-rotating credentials retrieved via the Instance Metadata Service (IMDS) — never stored on disk, with a limited TTL (typically hours). IAM User access keys are LONG-LIVED, static credentials that must be manually created, distributed, and rotated — if stored in environment variables/`.env` files, they risk being leaked via logs, git commits, or process listings, and remain valid until manually revoked.</details>

2. **Why are AWS Security Groups described as "stateful," and what does this mean practically?**
   <details><summary>EAnswer</summary>Stateful means that if inbound traffic is allowed (e.g., a request comes in on port 443), the corresponding OUTBOUND response traffic is AUTOMATICALLY allowed, regardless of outbound rules. Practically, this means you typically only need to configure INBOUND rules for most use cases — you don't need a separate outbound rule to allow the response to a request that was already permitted inbound. (Network ACLs, by contrast, are stateless and require explicit rules for both directions.)</details>

3. **Why should `HttpTokens: required` (IMDSv2) be enforced on EC2 instances?**
   <details><summary>Answer</summary>IMDSv1 allows retrieving instance metadata (including IAM role credentials) via simple GET requests with no authentication token. This makes it vulnerable to Server-Side Request Forgery (SSRF) attacks — if a web application has an SSRF vulnerability (e.g., it fetches a URL provided by user input), an attacker could trick it into requesting `http://169.254.169.254/latest/meta-data/iam/security-credentials/ROLE` and steal the IAM role's temporary credentials. IMDSv2 requires a session token obtained via a PUT request with specific headers, which is much harder to trigger via a typical SSRF (most SSRF vulnerabilities only allow GET requests).</details>

4. **In a 3-tier architecture (web servers + database), how would Security Groups typically be configured to follow least-privilege?**
   <details><summary>Answer</summary>The web tier's Security Group allows inbound HTTPS (443) from the load balancer/internet, and SSH (22) from a specific admin IP/bastion. The database tier's Security Group allows inbound on the database port (e.g., 27017 for MongoDB, 3306 for MySQL) ONLY from the WEB TIER'S Security Group (referenced by Security Group ID, not CIDR) — meaning only instances in the web tier can reach the database, and the database is NOT reachable from the internet or even from arbitrary instances within the VPC.</details>

5. **What is the relationship between EC2 "User Data" and the Linux boot process from Module 02?**
   <details><summary>Answer</summary>User Data is a script provided at instance launch that the `cloud-init` service (which runs as part of the systemd boot sequence, Module 02/10) executes ONCE during the FIRST boot, as root. It fits into the boot sequence AFTER the kernel has booted and systemd has started essential services, but BEFORE the instance is considered "ready" — commonly used to install packages, configure services, and start applications, effectively automating what would otherwise be manual post-boot configuration steps.</details>

---

## 17. Interview Questions

1. **Q: Your Node.js application running on EC2 needs to read/write files to an S3 bucket. Walk through how you'd set this up securely, and what's happening "under the hood" when the app calls `s3.getObject()`.**
   **A:** First, create an IAM Policy granting only the specific permissions needed (e.g., `s3:GetObject` and `s3:PutObject` on `arn:aws:s3:::my-bucket/*` — NOT `s3:*` on `*`). Create an IAM Role with this policy attached, and an EC2 Instance Profile wrapping that role. Attach the Instance Profile to the EC2 instance (at launch or via `aws ec2 associate-iam-instance-profile`). In the application code, use the AWS SDK normally (`new S3Client({})`) WITHOUT specifying credentials — the SDK's default credential provider chain checks IMDS automatically. Under the hood: when `s3.getObject()` is called, the SDK first checks for credentials in environment variables/config files (none present), then queries IMDS (`http://169.254.169.254/latest/meta-data/iam/security-credentials/<role-name>`) — IMDSv2 requires a session token first. IMDS returns temporary credentials (AccessKeyId, SecretAccessKey, SessionToken) which the SDK caches and uses to SIGN the S3 API request (SigV4 signing). AWS validates the signature and the role's policy permissions, and returns the object if authorized. The SDK automatically refreshes these credentials before they expire (typically every few hours) — completely transparent to application code.

2. **Q: A teammate suggests storing the database password as an environment variable directly in the EC2 instance's User Data script for simplicity. What are the risks, and what would you suggest instead?**
   **A:** Risks: (1) User Data is visible to anyone with `ec2:DescribeInstanceAttribute` permission on that instance (via `aws ec2 describe-instance-attribute --attribute userData`) — not as restricted as one might assume, especially in accounts with broad IAM permissions. (2) User Data is also accessible from WITHIN the instance via IMDS (`curl http://169.254.169.254/latest/user-data`) — any process or compromised application on the instance can read it. (3) If the User Data script is stored in version control (e.g., as part of Terraform/CloudFormation templates) for reproducibility, the secret ends up in git history (Module 15's lesson). Better alternatives: use AWS Secrets Manager or Systems Manager Parameter Store (SecureString type) to store the database password — the EC2 instance's IAM role is granted permission to retrieve THIS SPECIFIC secret (`secretsmanager:GetSecretValue` on the specific secret ARN), and the application retrieves it at STARTUP via the AWS SDK, never persisting it to disk in plaintext, with built-in support for automatic rotation.

3. **Q: Explain how you would troubleshoot "I can't SSH into my EC2 instance" systematically, connecting AWS-level and Linux-level checks.**
   **A:** Work through layers from outside-in: (1) AWS networking — is the instance in a public subnet with a public IP/Elastic IP, and does the route table have a route to an Internet Gateway? (2) Security Group — does the inbound rules include port 22 from your current IP (note: if your IP changed since the rule was created, e.g., due to dynamic home IP, this is a VERY common cause)? (3) Network ACLs — less commonly an issue (default allows all), but check if custom NACLs block port 22. (4) Instance health — check EC2 console "Status checks" — both system and instance status should show "passed"; if instance status check fails, the OS itself may not be booting correctly (check "Get System Log" for boot errors, Module 02). (5) If all AWS-level checks pass but SSH still fails/times out — could be a host-level firewall (`ufw`, Module 13) blocking port 22, or `sshd` not running/misconfigured (Module 12) — use EC2 Instance Connect or Session Manager (which don't require port 22/SSH at all) to get a session and check `systemctl status sshd`, `sudo ufw status`. (6) "Connection refused" (vs timeout) usually means the AWS networking layers are fine but `sshd` isn't listening — vs "timeout" suggesting a Security Group/NACL/routing issue blocking the connection before it reaches the host.

4. **Q: How do Security Groups and host-based firewalls (ufw/iptables) complement each other, and can you give a scenario where having BOTH prevented an incident that having only ONE wouldn't have?**
   **A:** They complement each other as defense-in-depth layers (Module 13): Security Groups operate at the AWS network/hypervisor level (before traffic reaches the instance's network interface), while host firewalls operate within the instance's own kernel. Scenario: imagine a database server's Security Group is misconfigured (perhaps via an automation script bug or a developer temporarily opening port 5432 to `0.0.0.0/0` for debugging and forgetting to revert it). If the host firewall (`ufw`) on that instance ALSO has a default-deny policy and only explicitly allows database connections from the application tier's specific internal IP range, then even with the Security Group misconfiguration, external connection attempts to port 5432 would still be DROPPED by `ufw` at the host level — the host firewall acts as a safety net for Security Group misconfigurations. Conversely, if only the host firewall were configured (no Security Group restrictions) and IT had a bug/misconfiguration, the Security Group would be the safety net. Neither layer alone provides the same protection as both together.

5. **Q: Your team is moving from a single large EC2 instance running everything (Node.js app + MongoDB) to a more resilient architecture. What changes would you recommend, drawing on Modules 14, 17, and 18?**
   **A:** (1) Separate concerns onto different instances/services: the Node.js application tier (potentially multiple instances behind a load balancer for redundancy and zero-downtime deploys, Module 15) and the database tier (either a dedicated EC2 instance with EBS-backed storage on a separate volume — Module 14's lesson on separating data onto its own volume — or a managed service like DocumentDB/RDS for automated backups, failover, patching). (2) Use an Auto Scaling Group for the application tier, with a launch template defining an AMI (pre-baked with dependencies, Module 16's image concepts applied to AMIs) and User Data for final configuration — enables automatic replacement of unhealthy instances and horizontal scaling based on load (`kubectl top`-like metrics via CloudWatch). (3) Place the database in a PRIVATE subnet (no direct internet access), with Security Groups restricting access to only the application tier's Security Group (least privilege, this module's lesson). (4) Implement EBS snapshots on a schedule for the database volume (Module 14) as a backup strategy. (5) If moving toward containers, this architecture maps naturally to ECS or EKS (Module 17) — the application tier becomes a service of containers, with the same Security Group/networking principles applied at the container/pod level via Security Groups for ENIs or Network Policies.

---

## 18. Advanced Topics

- **VPC design**: public/private subnets, NAT gateways, route tables, VPC peering.
- **AWS Systems Manager**: Session Manager (SSH-less access), Patch Manager, Parameter Store.
- **Auto Scaling Groups and Launch Templates**: defining reproducible instance configurations.
- **CloudWatch**: metrics, logs (agent-based log shipping from `/var/log`, extending Module 11), alarms.
- **Spot Instances**: cost optimization with interruptible compute — requires handling termination notices via IMDS.
- **AWS Certificate Manager + ALB**: managed SSL termination as an alternative to Let's Encrypt on individual instances (Project 4).

---

## 19. Summary

- An EC2 instance is a Linux server — every concept from Modules 01-17 applies directly, with AWS adding metadata services, IAM, and managed networking/storage layers.
- IAM Roles provide temporary, auto-rotating credentials via IMDS — the secure alternative to hardcoded access keys (extends Module 15's environment variable security).
- Security Groups (AWS-level, stateful) and host firewalls (`ufw`, Module 13) together provide defense-in-depth.
- EBS volumes follow the exact attach/format/mount/resize workflow from Module 14, with AWS API calls for the cloud-specific steps (create/attach/modify volume).
- User Data + cloud-init extends Module 02's boot process for automated instance initialization.

**Connects To:**
- **CI/CD** → deployment scripts targeting EC2 instances by tag, AMI building pipelines (Module 19).
- **Kubernetes** → EKS nodes are EC2 instances with the same IAM/Security Group concepts applied (Module 17).
- **Production Ops** → infrastructure as code (Terraform/CloudFormation), Auto Scaling, monitoring via CloudWatch (Module 20).

**Previous module:** [Module 17 — Linux for Kubernetes](../module-17-linux-for-kubernetes/README.md) | **Next module:** [Module 19 — Linux for CI/CD](../module-19-linux-for-cicd/README.md)
