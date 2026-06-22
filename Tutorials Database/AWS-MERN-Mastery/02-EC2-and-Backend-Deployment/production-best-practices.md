# Module 02: EC2 & Backend Deployment — Production Best Practices

## Server Hardening Checklist

```bash
# 1. Update all packages on first boot
sudo apt-get update && sudo apt-get upgrade -y

# 2. Disable root SSH login
sudo sed -i 's/PermitRootLogin yes/PermitRootLogin no/' /etc/ssh/sshd_config
sudo systemctl restart sshd

# 3. Set up automatic security updates
sudo apt-get install -y unattended-upgrades
sudo dpkg-reconfigure --priority=low unattended-upgrades

# 4. Install and configure fail2ban (blocks brute-force SSH)
sudo apt-get install -y fail2ban
sudo systemctl enable fail2ban

# 5. Configure firewall (redundant with Security Groups but defense-in-depth)
sudo ufw allow 22/tcp
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

## Nginx Production Configuration

```nginx
# /etc/nginx/sites-available/mern-api
server {
    listen 80;
    server_name api.myapp.com;
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name api.myapp.com;

    # SSL — managed by Certbot
    ssl_certificate /etc/letsencrypt/live/api.myapp.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/api.myapp.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    # Security headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header X-Frame-Options DENY always;
    add_header X-Content-Type-Options nosniff always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip
    gzip on;
    gzip_types application/json text/plain application/javascript;
    gzip_min_length 1000;

    # Rate limiting at Nginx level (extra layer before Node.js)
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;

    # Body size limit
    client_max_body_size 50M;
    client_body_timeout 60s;

    location / {
        limit_req zone=api burst=20 nodelay;

        proxy_pass http://127.0.0.1:3000;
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

    # Block common attack paths
    location ~* \.(git|env|htaccess|htpasswd|ini|log|sh|sql|conf) {
        deny all;
    }
}
```

## PM2 Best Practices

```bash
# Always start with --env production
pm2 start ecosystem.config.js --env production

# Zero-downtime reload (graceful — waits for current requests to finish)
pm2 reload mern-api

# Never use restart in production unless reload fails
# pm2 restart mern-api  ← briefly kills all workers simultaneously

# Monitor live
pm2 monit

# Check for memory leaks (increasing memory over time = leak)
pm2 show mern-api

# Set up log rotation
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 50M
pm2 set pm2-logrotate:retain 7
```

## Deployment Process (Zero-Downtime)

```bash
#!/bin/bash
# deploy.sh — run from CI/CD or manually

set -e  # Exit on any error

echo "=== Starting deployment ==="

# Pull latest code
cd /app
git fetch origin main
git checkout main
git pull origin main

# Install dependencies (production only)
npm ci --only=production

# Run database migrations if any
if [ -f "scripts/migrate.js" ]; then
  node scripts/migrate.js
fi

# Reload PM2 (graceful — zero downtime)
pm2 reload ecosystem.config.js --env production

echo "=== Deployment complete ==="
pm2 list
```

## CloudWatch Logs Setup on EC2

```bash
# Install CloudWatch agent
sudo apt-get install -y amazon-cloudwatch-agent

# Configure agent
sudo tee /opt/aws/amazon-cloudwatch-agent/etc/amazon-cloudwatch-agent.json <<EOF
{
  "logs": {
    "logs_collected": {
      "files": {
        "collect_list": [
          {
            "file_path": "/var/log/pm2/mern-api-out.log",
            "log_group_name": "/ec2/mern-api",
            "log_stream_name": "{instance_id}/out",
            "timezone": "UTC"
          },
          {
            "file_path": "/var/log/pm2/mern-api-error.log",
            "log_group_name": "/ec2/mern-api",
            "log_stream_name": "{instance_id}/error",
            "timezone": "UTC"
          },
          {
            "file_path": "/var/log/nginx/access.log",
            "log_group_name": "/ec2/mern-api/nginx",
            "log_stream_name": "{instance_id}/nginx-access"
          }
        ]
      }
    }
  }
}
EOF

sudo systemctl enable amazon-cloudwatch-agent
sudo systemctl start amazon-cloudwatch-agent
```

## Security Checklist Before Going Live

- [ ] Security Group: port 3000 not open to internet
- [ ] Security Group: SSH (22) restricted to your IP only
- [ ] Elastic IP allocated and associated
- [ ] SSL certificate installed and auto-renews (Certbot)
- [ ] Nginx HSTS header configured
- [ ] NODE_ENV=production confirmed (`pm2 env 0 | grep NODE_ENV`)
- [ ] MongoDB URI uses non-root DB user with read/write only
- [ ] All secrets in Secrets Manager, not `.env` files on disk
- [ ] IAM role attached (verify with `curl http://169.254.169.254/latest/meta-data/iam/info`)
- [ ] CloudWatch agent running and sending logs
- [ ] CPU alarm configured (alert at 80%)
- [ ] PM2 startup configured (`pm2 startup` then `pm2 save`)
- [ ] Automatic security updates enabled (`unattended-upgrades`)
- [ ] `/health` endpoint returns 200 and DB status
- [ ] Graceful shutdown tested (`kill -SIGTERM $(cat /var/run/pm2/mern-api.pid)`)
