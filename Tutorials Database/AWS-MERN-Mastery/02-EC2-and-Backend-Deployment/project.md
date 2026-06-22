# Module 02: Capstone Project — Deploy a MERN API to EC2

## Project: "TaskFlow API" Production Deployment

Deploy a production-ready Node.js REST API to EC2 with full Nginx + PM2 setup, HTTPS, proper IAM role, and monitoring.

**Time estimate:** 4-6 hours

---

## Requirements

1. **EC2 Instance** — t3.small, Ubuntu 22.04, in us-east-1
2. **IAM Role** — EC2-NodeAPI-Role from Module 01 attached
3. **Security Group** — SSH from your IP only, HTTP/HTTPS open
4. **Node.js API** — Express with /health, /api/users CRUD endpoints
5. **MongoDB** — Connected to Atlas free tier
6. **PM2** — Cluster mode, starts on boot
7. **Nginx** — Reverse proxy with security headers
8. **HTTPS** — Let's Encrypt SSL certificate
9. **Elastic IP** — Static IP assigned
10. **CloudWatch** — CPU and status check alarms configured
11. **Terraform** — Entire infrastructure defined as code

---

## Deliverables

### Source Code: `/source-code/backend/`
- `server.js` — Production Express app (use the provided template)
- `routes/users.js`
- `controllers/usersController.js`
- `ecosystem.config.js` — PM2 configuration
- `package.json`

### Infrastructure: `/terraform/`
- `main.tf`
- `variables.tf`
- `outputs.tf`
- `userdata.sh.tpl`

### Config Files:
- `nginx-config/mern-api.conf` — Your Nginx config
- `deployment-log.md` — Record every step you took

---

## Testing Your Deployment

```bash
# 1. Health check
curl https://api.yourdomain.com/health
# Expected:
# {
#   "status": "ok",
#   "database": "connected",
#   "uptime": 3600
# }

# 2. Create a user
curl -X POST https://api.yourdomain.com/api/users/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Nikhil","email":"nikhil@test.com","password":"Test1234!"}'

# 3. Login
curl -X POST https://api.yourdomain.com/api/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"nikhil@test.com","password":"Test1234!"}'

# 4. Rate limit test (should fail after 10 requests to /auth)
for i in {1..15}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST https://api.yourdomain.com/api/users/login \
    -H "Content-Type: application/json" \
    -d '{"email":"test@test.com","password":"wrong"}'
done
# First 10: 401 (wrong password)
# After 10: 429 (too many requests)

# 5. Verify PM2 cluster mode
ssh mern-api "pm2 status"
# Should show multiple instances (one per CPU)

# 6. Zero-downtime reload
ssh mern-api "pm2 reload mern-api"
# Should reload without any failed requests
```

---

## Bonus Challenges

1. **Configure log rotation** — Set up Nginx and PM2 log rotation with logrotate
2. **Set up Fail2Ban** — Auto-ban IPs with too many failed SSH attempts
3. **Deploy update script** — Write a `deploy.sh` script that does: git pull → npm install → pm2 reload
4. **CloudWatch agent** — Install the CloudWatch agent to push memory and disk metrics (EC2 doesn't send these by default)
5. **Snapshot automation** — Write a Lambda (preview of Module 09) or cron job that takes an EBS snapshot daily

---

## Common Issues & Fixes

**502 Bad Gateway from Nginx:**
```bash
# Node.js isn't running or crashed
pm2 status
pm2 logs mern-api --lines 50
# If stopped: pm2 start ecosystem.config.js --env production
```

**SSH Connection Refused:**
```bash
# Security group doesn't allow your IP
# Go to EC2 → Security Groups → Edit inbound rules
# Add your current IP to port 22
```

**MongoDB Connection Timeout:**
```bash
# Atlas hasn't whitelisted your EC2 IP
# MongoDB Atlas → Network Access → Add IP → YOUR_ELASTIC_IP
```

**PM2 Not Starting on Reboot:**
```bash
# Forgot to run pm2 startup + pm2 save
pm2 startup
# Copy and run the command it outputs
pm2 save
```

**Certificate Issues (HTTPS):**
```bash
sudo certbot renew
sudo nginx -t && sudo systemctl reload nginx
```
