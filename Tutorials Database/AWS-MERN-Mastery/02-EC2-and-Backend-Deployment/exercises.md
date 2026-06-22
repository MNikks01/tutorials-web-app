# Module 02: EC2 & Backend Deployment — Exercises

## Exercise 1: Launch and Access an EC2 Instance

**Goal:** Launch a t3.micro, connect via SSH, verify the instance profile.

1. Using the AWS Console, launch an Ubuntu 22.04 t3.micro instance in us-east-1a with:
   - A new key pair (save the .pem file)
   - A new security group allowing SSH from your IP only
   - No public IP (use a Session Manager connection if preferred)

2. SSH in and run:
```bash
# Verify Node.js is not installed yet
node --version

# Check what IAM role is attached (should show none initially)
curl -s http://169.254.169.254/latest/meta-data/iam/info

# Check instance metadata
curl -s http://169.254.169.254/latest/meta-data/instance-id
curl -s http://169.254.169.254/latest/meta-data/instance-type
```

3. Attach an IAM role with AmazonSSMManagedInstanceCore and repeat the metadata curl.

**Deliverable:** Screenshot showing successful SSH and instance-id output.

---

## Exercise 2: Full Server Setup from Scratch

**Goal:** Configure a t3.small with everything needed for a production Node.js API.

Using the bootstrap script or step-by-step:

```bash
# Your script should:
# 1. Update system packages
# 2. Install Node.js 20 via NodeSource
# 3. Install PM2 globally
# 4. Install Nginx
# 5. Create /app directory with correct ownership
# 6. Configure PM2 startup
```

Write your own bootstrap script without looking at the guide. Then compare against `practical-guide.md`.

---

## Exercise 3: Deploy the Sample API

**Goal:** Clone and run the Module 02 sample backend on your EC2 instance.

```bash
# On EC2:
cd /app
git clone https://github.com/YOUR_FORK/aws-mern-mastery.git .
cd 02-EC2-and-Backend-Deployment/source-code/backend
npm ci

# Create a .env file (using values from Secrets Manager or placeholders)
cat > .env <<EOF
NODE_ENV=production
PORT=3000
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/mydb
JWT_SECRET=change-this-to-a-32-char-minimum-secret
ALLOWED_ORIGINS=https://myapp.com
EOF

pm2 start ecosystem.config.js --env production
```

Verify:
```bash
curl http://localhost:3000/health
# Expected: {"status":"healthy","db":"connected","uptime":...}

pm2 list
# Expected: mern-api | online | cluster
```

---

## Exercise 4: Configure Nginx as Reverse Proxy

**Goal:** Set up Nginx to proxy requests to your Node.js app.

1. Create the Nginx site config for `http` only (we'll add SSL in Exercise 5):
```bash
sudo nano /etc/nginx/sites-available/mern-api
```

2. Write a config that:
   - Listens on port 80
   - Proxies all requests to `http://127.0.0.1:3000`
   - Sets `X-Forwarded-For` and `X-Real-IP` headers
   - Sets `client_max_body_size 50M`

3. Enable the site and verify:
```bash
sudo nginx -t
sudo systemctl reload nginx
curl http://YOUR_ELASTIC_IP/health
```

---

## Exercise 5: Add HTTPS with Let's Encrypt

**Prerequisite:** You need a domain name pointed to your EC2's Elastic IP.

```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d api.yourdomain.com

# Verify auto-renewal
sudo certbot renew --dry-run
```

Test:
```bash
curl https://api.yourdomain.com/health
# Should return 200 with JSON
```

---

## Exercise 6: Zero-Downtime Deployment Test

**Goal:** Prove that `pm2 reload` does not drop requests.

**Terminal 1 — continuous traffic:**
```bash
while true; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health)
  echo "$(date +%H:%M:%S) $STATUS"
  sleep 0.1
done
```

**Terminal 2 — trigger reload:**
```bash
pm2 reload mern-api
```

Observe: Terminal 1 should show uninterrupted 200 responses. If you see any non-200, investigate your `graceful shutdown` implementation.

---

## Exercise 7: CloudWatch Alarm on CPU

Create a CloudWatch alarm that:
- Triggers when CPU > 80% for 5 minutes
- Sends email via SNS

```bash
# Create SNS topic
aws sns create-topic --name mern-alerts
aws sns subscribe \
  --topic-arn arn:aws:sns:us-east-1:ACCOUNT_ID:mern-alerts \
  --protocol email \
  --notification-endpoint your@email.com

# Confirm the subscription email, then create alarm
aws cloudwatch put-metric-alarm \
  --alarm-name "ec2-cpu-high" \
  --metric-name CPUUtilization \
  --namespace AWS/EC2 \
  --dimensions Name=InstanceId,Value=YOUR_INSTANCE_ID \
  --statistic Average \
  --period 300 \
  --threshold 80 \
  --comparison-operator GreaterThanThreshold \
  --evaluation-periods 2 \
  --alarm-actions arn:aws:sns:us-east-1:ACCOUNT_ID:mern-alerts
```

**Test:** Stress the CPU with `stress --cpu 2 --timeout 600` and verify the alarm fires.

---

## Exercise 8: Terraform — Reproduce from Code

Using the Terraform config in `terraform/`, bring up the complete EC2 stack:

```bash
cd terraform/
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars with your values

terraform init
terraform plan   # Review what will be created
terraform apply  # Create resources

# Verify outputs
terraform output
# Should show: instance_id, elastic_ip, ssh_command

# SSH using the output command
$(terraform output -raw ssh_command)
```

**Deliverable:** `terraform show` output showing all created resources.

**Cleanup (important — avoid charges):**
```bash
terraform destroy
```
