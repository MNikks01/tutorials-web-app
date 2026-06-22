# Module 02: EC2 & Backend Deployment — Common Mistakes

## 1. Running Node.js Directly Without a Process Manager

**Mistake:**
```bash
node server.js &
# Process dies on crash, doesn't restart, no clustering
```

**Fix:**
```bash
pm2 start ecosystem.config.js --env production
pm2 startup  # Auto-restart on server reboot
pm2 save
```

**Why it matters:** EC2 instances reboot during maintenance windows (AWS patches). Without `pm2 startup`, your app stays down after every reboot until you SSH in manually.

---

## 2. Binding Node.js to localhost Instead of 0.0.0.0

**Mistake:**
```javascript
app.listen(3000, 'localhost', ...);
// Nginx can't reach this — it connects via 127.0.0.1 which works,
// but inside Docker/ECS containers localhost only means the container itself
```

**Fix:**
```javascript
app.listen(3000, '0.0.0.0', ...);
// Or just:
app.listen(3000);  // Defaults to 0.0.0.0
```

**ECS symptom:** Container health check fails with connection refused even though the app started successfully.

---

## 3. Security Group Allowing 0.0.0.0/0 on Port 3000

**Mistake:** Opening the Node.js port directly to the internet for debugging.

```
Inbound: TCP 3000, 0.0.0.0/0  ← bypass Nginx completely
```

**Fix:** Node.js should never be directly internet-accessible. Nginx handles HTTPS termination and adds rate limiting, headers, and caching.

```
Inbound: TCP 80, 0.0.0.0/0    ← Nginx HTTP
Inbound: TCP 443, 0.0.0.0/0   ← Nginx HTTPS
Inbound: TCP 22, YOUR_IP/32   ← SSH from your IP only
# No port 3000 rule — Node.js is internal only
```

---

## 4. Not Setting trust proxy Behind Nginx

**Mistake:** Ignoring `app.set('trust proxy', 1)` when behind Nginx.

**Symptoms:**
- `req.ip` shows `127.0.0.1` instead of real client IP
- Rate limiting treats all users as one IP — everyone gets throttled together
- `req.secure` is false even on HTTPS

**Fix:**
```javascript
app.set('trust proxy', 1);  // Trust first proxy (Nginx)
// Now req.ip correctly reads X-Forwarded-For header
```

---

## 5. Hardcoding MongoDB URI in Code

**Mistake:**
```javascript
// server.js
mongoose.connect('mongodb+srv://admin:password123@cluster.mongodb.net/mydb');
```

**Consequences:** Password committed to git, visible in GitHub, no way to rotate without redeploying.

**Fix:**
```javascript
mongoose.connect(process.env.MONGODB_URI);
// Store in Secrets Manager, inject via .env or EC2 userdata
```

**If you've already committed credentials:** Rotate them immediately. Assume they are compromised. Check CloudTrail for suspicious activity.

---

## 6. MongoDB Connection Pool Misconfiguration with PM2 Cluster

**Mistake:** PM2 cluster with 4 workers × default pool size 100 = 400 connections to MongoDB Atlas M10 (max 1500 — gets saturated fast as you scale EC2 instances).

**Fix:**
```javascript
await mongoose.connect(process.env.MONGODB_URI, {
  maxPoolSize: 5,       // Per PM2 worker — 4 workers = 20 total connections
  minPoolSize: 1,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
});
```

Rule of thumb: `maxPoolSize = totalConnections / (numEC2Instances × numPM2Workers)`.

---

## 7. Nginx Not Configured for Large Uploads

**Mistake:** Default Nginx config rejects payloads over 1MB.

```
nginx: [error] client intended to send too large body: 5242880 bytes
```

**Fix** in `/etc/nginx/nginx.conf` or site config:
```nginx
client_max_body_size 50M;   # Match your Node.js body-parser limit
```

---

## 8. Forgetting to Set NODE_ENV=production

**Mistake:** Running with `NODE_ENV=development` in production.

**Consequences:**
- Detailed error stack traces returned to clients (security risk)
- Express doesn't cache templates
- Some libraries (like morgan) use verbose output
- Winston/logging might write at debug level

**Fix:**
```bash
# In PM2 ecosystem.config.js
env_production: {
  NODE_ENV: 'production',
}
# Start with:
pm2 start ecosystem.config.js --env production
```

---

## 9. No Graceful Shutdown — Dropping In-Flight Requests

**Mistake:** When PM2 restarts a worker or ECS stops a container, the process is killed immediately. Active requests get dropped, DB connections leak.

**Fix:**
```javascript
process.on('SIGTERM', async () => {
  // Stop accepting new connections
  server.close(async () => {
    // Finish in-flight requests, then close DB
    await mongoose.connection.close();
    process.exit(0);
  });
  // Force kill after 30s if requests don't finish
  setTimeout(() => process.exit(1), 30000);
});
```

---

## 10. Elastic IP Not Associated — IP Changes on Stop/Start

**Mistake:** Using the auto-assigned public IP, then stopping and starting the instance (e.g., to save costs overnight). The IP changes.

**Symptom:** DNS records point to old IP, app is unreachable.

**Fix:** Allocate an Elastic IP and associate it with the instance. EIPs are free while associated; $0.005/hr while unattached.

```bash
aws ec2 allocate-address --domain vpc
aws ec2 associate-address --instance-id i-xxx --allocation-id eipalloc-xxx
```

---

## 11. SSH Key Permissions Too Open

**Mistake:**
```bash
ssh -i ~/Downloads/mykey.pem ec2-user@IP
# Permissions 0644 for 'mykey.pem' are too open.
# It is required that your private key files are NOT accessible by others.
```

**Fix:**
```bash
chmod 400 ~/.ssh/mykey.pem
# 400 = read-only for owner, no permissions for group/others
```
