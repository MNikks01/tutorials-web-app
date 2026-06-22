# Module 02: Practical Guide — Full EC2 Deployment

## Step 1: Launch an EC2 Instance

### Via AWS Console

1. **Navigate:** AWS Console → EC2 → Launch Instance
2. **Name:** `mern-api-server`
3. **AMI:** Ubuntu Server 22.04 LTS (HVM), SSD Volume Type
4. **Instance type:** `t3.small` (or `t3.micro` for free tier)
5. **Key pair:**
   - Click **Create new key pair**
   - Name: `mern-api-key`
   - Type: RSA, Format: `.pem`
   - **Download and save it** — you cannot download again
   - Move it: `mv ~/Downloads/mern-api-key.pem ~/.ssh/`
   - Secure it: `chmod 400 ~/.ssh/mern-api-key.pem`

6. **Network settings:**
   - VPC: Default VPC
   - Subnet: us-east-1a
   - Auto-assign public IP: Enable
   - Firewall (Security Groups): Create new
     - Name: `mern-api-sg`
     - Rule 1: SSH, port 22, Source: My IP
     - Rule 2: HTTP, port 80, Source: 0.0.0.0/0
     - Rule 3: HTTPS, port 443, Source: 0.0.0.0/0

7. **Storage:** 30 GiB gp3

8. **Advanced details:**
   - IAM instance profile: `EC2-NodeAPI-Profile` (from Module 01)

9. **Launch Instance**

---

## Step 2: Connect to the Instance

```bash
# Get your instance's public IP from EC2 Console
EC2_IP="YOUR_EC2_PUBLIC_IP"

# Connect via SSH
ssh -i ~/.ssh/mern-api-key.pem ubuntu@$EC2_IP

# If permission denied:
chmod 400 ~/.ssh/mern-api-key.pem

# Add to SSH config for easier access
cat >> ~/.ssh/config << EOF
Host mern-api
  HostName $EC2_IP
  User ubuntu
  IdentityFile ~/.ssh/mern-api-key.pem
EOF

# Now you can just:
ssh mern-api
```

---

## Step 3: Configure the Server (Run on EC2)

```bash
# Update package list
sudo apt update && sudo apt upgrade -y

# Install Node.js 20 via NodeSource
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs

# Verify
node --version   # v20.x.x
npm --version    # 10.x.x

# Install PM2 globally
sudo npm install -g pm2

# Install Nginx
sudo apt install -y nginx

# Install git
sudo apt install -y git

# Create app directory
sudo mkdir -p /var/www/app
sudo chown ubuntu:ubuntu /var/www/app

# Verify versions
nginx -v
pm2 --version
git --version
```

---

## Step 4: Deploy Your Node.js App

```bash
# On EC2 — clone your app
cd /var/www/app
git clone https://github.com/YOUR_USERNAME/YOUR_REPO.git .

# Or copy files from local machine (alternative)
# On local machine:
# rsync -avz --exclude 'node_modules' --exclude '.git' \
#   ./ ubuntu@EC2_IP:/var/www/app/

# Install production dependencies
cd /var/www/app
npm install --production

# Create .env file (for non-sensitive config only)
# Use Secrets Manager for sensitive data (Module 07)
cat > /var/www/app/.env << 'EOF'
PORT=3000
NODE_ENV=production
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/mydb
EOF

# Test the app runs
node server.js
# Ctrl+C to stop — we'll use PM2 next
```

---

## Step 5: Set Up PM2

```bash
# Start app with PM2
pm2 start /var/www/app/server.js --name "mern-api"

# Or use ecosystem config (recommended):
cat > /var/www/app/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [{
    name: 'mern-api',
    script: 'server.js',
    cwd: '/var/www/app',
    instances: 'max',        // One process per CPU core
    exec_mode: 'cluster',    // Enable cluster mode
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: '/var/log/pm2/mern-api-error.log',
    out_file: '/var/log/pm2/mern-api-out.log',
    merge_logs: true,
    max_memory_restart: '512M'  // Restart if memory exceeds 512MB
  }]
};
EOF

sudo mkdir -p /var/log/pm2
sudo chown ubuntu:ubuntu /var/log/pm2

# Start with ecosystem config
pm2 start /var/www/app/ecosystem.config.js --env production

# Save PM2 process list
pm2 save

# Configure PM2 to start on system boot
pm2 startup
# Copy and run the command it outputs (starts with sudo env PATH=...)
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u ubuntu --hp /home/ubuntu

# Verify it's running
pm2 status
pm2 logs mern-api --lines 50
```

---

## Step 6: Configure Nginx as Reverse Proxy

```bash
# Remove default Nginx site
sudo rm /etc/nginx/sites-enabled/default

# Create your API config
sudo nano /etc/nginx/sites-available/mern-api
```

Paste this content:
```nginx
server {
    listen 80;
    server_name api.myapp.com;    # Replace with your domain or EC2 IP

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip compression
    gzip on;
    gzip_types application/json text/plain text/css application/javascript;
    gzip_min_length 1024;

    # Proxy settings
    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;

        # Timeouts
        proxy_connect_timeout 60s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
    }

    # Health check endpoint (bypass proxy for fast response)
    location /health {
        access_log off;
        proxy_pass http://localhost:3000/health;
    }
}
```

```bash
# Enable the site
sudo ln -s /etc/nginx/sites-available/mern-api /etc/nginx/sites-enabled/

# Test config
sudo nginx -t
# Expected: nginx: configuration file /etc/nginx/nginx.conf test is successful

# Reload Nginx
sudo systemctl reload nginx
sudo systemctl enable nginx

# Verify it's running
sudo systemctl status nginx

# Test from local machine
curl http://YOUR_EC2_IP/health
```

---

## Step 7: Set Up HTTPS with Let's Encrypt (SSL)

> You need a domain pointed to your EC2 IP first (Step 8)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate (replace with your domain)
sudo certbot --nginx -d api.myapp.com

# Follow prompts:
# - Enter email
# - Agree to terms
# - Redirect HTTP to HTTPS: YES (option 2)

# Auto-renewal is set up automatically
# Test renewal:
sudo certbot renew --dry-run

# Certbot automatically updates your Nginx config for HTTPS
```

After certbot, your Nginx config will be updated with SSL settings automatically.

---

## Step 8: Assign Elastic IP and Set Up Route 53

### Elastic IP

1. EC2 Console → **Elastic IPs** → **Allocate Elastic IP**
2. Click **Allocate**
3. Select the new IP → **Actions** → **Associate Elastic IP**
4. Select your EC2 instance → **Associate**

### Route 53

1. Route 53 → **Hosted zones** → Select your domain (or create one)
2. **Create record**
   - Record name: `api`
   - Record type: `A`
   - Value: Your Elastic IP
   - TTL: 300
3. Click **Create records**

Wait 5-10 minutes for DNS propagation, then:
```bash
curl http://api.myapp.com/health
# Should return your API's health response
```

---

## Step 9: Set Up MongoDB Atlas Connection

```bash
# On your local machine — configure Atlas
# 1. Create free cluster at mongodb.com/cloud/atlas
# 2. Create database user (not admin)
# 3. Whitelist your EC2 Elastic IP
#    Network Access → Add IP Address → YOUR_ELASTIC_IP/32
# 4. Get connection string

# On EC2 — update .env
nano /var/www/app/.env
# MONGODB_URI=mongodb+srv://user:password@cluster0.xxxxx.mongodb.net/mydb?retryWrites=true&w=majority

# Reload the app
pm2 reload mern-api

# Test connection
curl http://localhost:3000/api/health
```

---

## Step 10: Verify Full Deployment

```bash
# On EC2:
pm2 status              # App running
sudo nginx -t           # Nginx config valid
sudo systemctl status nginx   # Nginx running

# From your local machine:
curl https://api.myapp.com/health
curl https://api.myapp.com/api/users

# Check logs if issues:
pm2 logs mern-api
sudo tail -f /var/log/nginx/error.log
sudo tail -f /var/log/nginx/access.log
```

---

## Deployment Checklist

- [ ] EC2 instance launched (Ubuntu 22.04, t3.small)
- [ ] SSH access working with key pair
- [ ] Node.js 20 installed
- [ ] PM2 installed and configured
- [ ] App running on port 3000
- [ ] PM2 set to start on boot (`pm2 startup`)
- [ ] Nginx configured as reverse proxy
- [ ] SSL certificate installed (Let's Encrypt)
- [ ] Elastic IP assigned
- [ ] Route 53 A record pointing to Elastic IP
- [ ] MongoDB Atlas connection working
- [ ] Security Group: port 3000 NOT open to internet
- [ ] IAM Role attached to EC2 instance
