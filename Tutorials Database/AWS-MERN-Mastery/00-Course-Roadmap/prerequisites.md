# Prerequisites: What You Need Before Starting

---

## Required Knowledge (You Must Already Know This)

### JavaScript & Node.js
- [ ] Async/await, Promises
- [ ] Express.js — building REST APIs
- [ ] npm/package.json management
- [ ] Environment variables (`.env`, `process.env`)
- [ ] Error handling middleware

### React
- [ ] Components, props, state
- [ ] Hooks (useState, useEffect, useContext)
- [ ] Routing (React Router)
- [ ] Axios or Fetch for API calls
- [ ] Building for production (`npm run build`)

### MongoDB
- [ ] CRUD operations
- [ ] Mongoose ODM
- [ ] Atlas or local MongoDB
- [ ] Indexing basics

### General Web Development
- [ ] HTTP methods (GET, POST, PUT, DELETE)
- [ ] RESTful API design
- [ ] JSON
- [ ] CORS
- [ ] JWT basics (what they are, not how to implement from scratch)
- [ ] Basic Linux commands (ls, cd, mkdir, nano/vim, chmod)
- [ ] SSH basics

### Git
- [ ] Clone, commit, push, pull
- [ ] Branching (main/feature branches)
- [ ] GitHub account

---

## Nice to Have (Will Be Taught if Needed)

- Docker basics (containers vs VMs)
- Basic networking (IP addresses, ports, DNS)
- Nginx as a concept (what a reverse proxy does)
- PM2 (process manager concept)

---

## Account Setup Checklist

### 1. AWS Account
```
https://aws.amazon.com/free

Free Tier includes (12 months):
- 750 hrs/month of t2.micro EC2
- 5 GB S3 storage
- 750 hrs/month of RDS (db.t2.micro)
- 1 million Lambda requests/month
- 5 GB CloudFront data transfer
```

> ⚠️ You WILL need a credit card. Set billing alerts immediately after account creation.

### 2. AWS CLI v2 Installation

**macOS:**
```bash
curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o "AWSCLIV2.pkg"
sudo installer -pkg AWSCLIV2.pkg -target /
aws --version
```

**Linux:**
```bash
curl "https://awscli.amazonaws.com/awscli-exe-linux-x86_64.zip" -o "awscliv2.zip"
unzip awscliv2.zip
sudo ./aws/install
aws --version
```

**Windows:**
Download and run the MSI installer from:
https://awscli.amazonaws.com/AWSCLIV2.msi

### 3. Terraform Installation

**macOS (Homebrew):**
```bash
brew tap hashicorp/tap
brew install hashicorp/tap/terraform
terraform --version
```

**Linux:**
```bash
wget -O- https://apt.releases.hashicorp.com/gpg | gpg --dearmor | \
  sudo tee /usr/share/keyrings/hashicorp-archive-keyring.gpg
echo "deb [signed-by=/usr/share/keyrings/hashicorp-archive-keyring.gpg] \
  https://apt.releases.hashicorp.com $(lsb_release -cs) main" | \
  sudo tee /etc/apt/sources.list.d/hashicorp.list
sudo apt update && sudo apt install terraform
```

### 4. Create IAM Admin User (Do NOT use root account)

After creating your AWS account:

1. Go to IAM → Users → Create User
2. Username: `mern-developer`
3. Attach policy: `AdministratorAccess` (for learning only — restrict in production)
4. Create Access Keys → Download CSV
5. Run:

```bash
aws configure
# Enter your Access Key ID and Secret Access Key
# Region: us-east-1
# Output format: json
```

5. Test:
```bash
aws sts get-caller-identity
# Should return your Account ID and user ARN
```

### 5. Enable MFA on Root Account

1. AWS Console → Top right → Security Credentials
2. Multi-factor authentication → Assign MFA device
3. Use Google Authenticator or Authy

---

## Mental Model Checklist

Before starting, internalize these concepts:

```
Cloud = Someone else's computers that you rent
Region = Geographic location (us-east-1 = N. Virginia)
Availability Zone = Data center within a region
Service = AWS product (EC2, S3, RDS, etc.)
Resource = Instance of a service (a specific EC2 server)
IAM = Who can do what to which resource
VPC = Your private network in AWS
```

---

## Recommended Pre-Reading (Optional but Helpful)

1. **AWS Well-Architected Framework** — 5 pillars overview
   - Operational Excellence, Security, Reliability, Performance, Cost Optimization
   - https://aws.amazon.com/architecture/well-architected/

2. **The 12-Factor App** — principles for production apps
   - https://12factor.net/

3. **Linux Command Line Basics**
   - If you're not comfortable with SSH and bash, spend 2-3 hours on this first

---

## Verify Your Setup

Run this script to verify everything is installed:

```bash
#!/bin/bash
echo "=== Checking Prerequisites ==="

# Node.js
node_version=$(node --version 2>/dev/null)
if [ $? -eq 0 ]; then
  echo "✅ Node.js: $node_version"
else
  echo "❌ Node.js: NOT INSTALLED"
fi

# npm
npm_version=$(npm --version 2>/dev/null)
if [ $? -eq 0 ]; then
  echo "✅ npm: $npm_version"
else
  echo "❌ npm: NOT INSTALLED"
fi

# AWS CLI
aws_version=$(aws --version 2>/dev/null)
if [ $? -eq 0 ]; then
  echo "✅ AWS CLI: $aws_version"
else
  echo "❌ AWS CLI: NOT INSTALLED"
fi

# AWS configuration
aws_identity=$(aws sts get-caller-identity 2>/dev/null)
if [ $? -eq 0 ]; then
  echo "✅ AWS Credentials: Configured"
  echo "   Identity: $aws_identity"
else
  echo "❌ AWS Credentials: NOT CONFIGURED"
fi

# Terraform
tf_version=$(terraform --version 2>/dev/null | head -1)
if [ $? -eq 0 ]; then
  echo "✅ Terraform: $tf_version"
else
  echo "❌ Terraform: NOT INSTALLED"
fi

# Git
git_version=$(git --version 2>/dev/null)
if [ $? -eq 0 ]; then
  echo "✅ Git: $git_version"
else
  echo "❌ Git: NOT INSTALLED"
fi

echo ""
echo "=== Setup Complete! Ready to start Module 01 ==="
```

Save as `check-prerequisites.sh`, run with `bash check-prerequisites.sh`.

All items should show ✅ before starting Module 01.
