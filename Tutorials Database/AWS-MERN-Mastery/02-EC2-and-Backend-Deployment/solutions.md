# Module 02: EC2 & Backend Deployment — Solutions

## Exercise 2 Solution: Bootstrap Script

```bash
#!/bin/bash
# bootstrap.sh — full server setup for Ubuntu 22.04

set -e
export DEBIAN_FRONTEND=noninteractive

echo "=== 1. System update ==="
apt-get update -y
apt-get upgrade -y

echo "=== 2. Node.js 20 ==="
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt-get install -y nodejs

echo "=== 3. PM2 ==="
npm install -g pm2

echo "=== 4. Nginx ==="
apt-get install -y nginx
systemctl enable nginx

echo "=== 5. App directory ==="
mkdir -p /app
useradd -r -s /bin/false nodeapp 2>/dev/null || true
chown nodeapp:nodeapp /app

echo "=== 6. PM2 startup ==="
env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu
# Note: run 'pm2 save' after first deploy

echo "=== 7. CloudWatch agent ==="
apt-get install -y amazon-cloudwatch-agent

echo "=== Done ==="
node --version
pm2 --version
nginx -v
```

## Exercise 3 Solution: .env from Secrets Manager

```bash
#!/bin/bash
# Load secrets from AWS Secrets Manager into .env

REGION="us-east-1"
SECRET_NAME="myapp/production/config"

# Fetch secret
SECRET=$(aws secretsmanager get-secret-value \
  --secret-id $SECRET_NAME \
  --region $REGION \
  --query SecretString \
  --output text)

# Write .env file
cat > /app/.env <<EOF
NODE_ENV=production
PORT=3000
MONGODB_URI=$(echo $SECRET | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['MONGODB_URI'])")
JWT_SECRET=$(echo $SECRET | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['JWT_SECRET'])")
ALLOWED_ORIGINS=$(echo $SECRET | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('ALLOWED_ORIGINS',''))")
EOF

chmod 600 /app/.env
chown nodeapp:nodeapp /app/.env
echo "Secrets written to /app/.env"
```

## Exercise 4 Solution: Nginx Config

```nginx
# /etc/nginx/sites-available/mern-api
server {
    listen 80;
    server_name _;

    client_max_body_size 50M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_connect_timeout 60s;
        proxy_read_timeout 60s;
    }

    location /health {
        proxy_pass http://127.0.0.1:3000/health;
        access_log off;  # Don't pollute logs with health check hits
    }
}
```

Enable it:
```bash
sudo ln -s /etc/nginx/sites-available/mern-api /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

## Exercise 6 Solution: Why Reload Doesn't Drop Requests

PM2 cluster reload works because:

1. Worker 1 (PID 1234) receives SIGTERM
2. Worker 1 calls `server.close()` — stops accepting new connections
3. Worker 1 finishes all in-flight requests
4. Meanwhile PM2 starts Worker 1-new (PID 1235) with new code
5. Worker 1-new begins accepting connections
6. Worker 1 exits cleanly
7. Repeat for Worker 2, 3, etc.

At all times, at least N-1 workers are serving traffic.

**For reload to be truly zero-downtime, your server.js MUST:**
```javascript
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
  // Without this, SIGTERM kills the process immediately
});
```

## Exercise 8 Solution: Common Terraform Issues

**Issue: `Error: No valid credential sources found`**
```bash
# Fix: configure AWS CLI credentials
aws configure
# Or: set environment variables
export AWS_PROFILE=myapp-dev
```

**Issue: `Error: InvalidKeyPair.NotFound`**
```bash
# The key pair in variables.tf doesn't exist yet
# Either create it in Console first, or use the aws_key_pair resource:
resource "aws_key_pair" "deployer" {
  key_name   = "mern-deployer"
  public_key = file("~/.ssh/id_rsa.pub")
}
```

**Issue: SSH connection timeout after `terraform apply`**
```bash
# Security group might be blocking your current IP
# Get your current IP:
curl ifconfig.me

# Check the security group rule:
terraform state show aws_security_group.ec2
# Update allowed_ssh_cidrs variable to your current IP
```
