# Module 08: VPC & Route 53 — Common Mistakes

## 1. Not Setting `app.set('trust proxy', 1)`

**Mistake:** Express deployed behind an ALB without trust proxy setting.

**Problems:**
- `req.ip` returns ALB internal IP (10.x.x.x) instead of client IP
- Rate limiting treats all users as the same IP
- `req.protocol` returns `http` instead of `https` (ALB terminated SSL)

**Fix:**
```javascript
app.set('trust proxy', 1);  // Add before routes
// Now req.ip returns client IP from X-Forwarded-For
// req.protocol returns 'https'
```

---

## 2. Putting DB Instances in Public Subnets

**Mistake:** Creating RDS with `publicly_accessible = true` in a public subnet.

**Problem:** Database port (5432/3306) exposed to internet. Bots start brute-forcing within minutes.

**Fix:** RDS always goes in private (preferably dedicated database) subnets. Only your EC2/ECS app tier can connect to it.

---

## 3. One NAT Gateway for Multiple AZs

**Mistake:** Creating one NAT Gateway in `us-east-1a` and routing all private subnets through it.

**Problem:** If `us-east-1a` has an outage, all private subnets lose internet access — even the ones in `us-east-1b`. Also incurs cross-AZ data transfer fees ($0.01/GB).

**Fix for production:** One NAT Gateway per AZ. Costs ~$45/month × num_AZs but provides HA.

**Acceptable for dev:** Single NAT to save cost (downtime during AZ failure is acceptable in dev).

---

## 4. CNAME at Root Domain

**Mistake:**
```
myapp.com  CNAME  d1234abcd.cloudfront.net
```

**Problem:** RFC prohibits CNAME at the zone apex. Many DNS registrars will reject this, or it causes unexpected behavior.

**Fix:** Use Route 53 Alias record instead:
```
myapp.com  A  ALIAS  d1234abcd.cloudfront.net
```

---

## 5. Security Group Allows 0.0.0.0/0 on All Ports

**Mistake:**
```bash
aws ec2 authorize-security-group-ingress \
  --group-id $SG --protocol -1 --cidr 0.0.0.0/0  # All traffic from internet
```

**Problem:** EC2 is open to everything. Port 22 (SSH), port 3306 (MySQL), port 27017 (MongoDB) all reachable from internet.

**Fix:** Only open the specific ports needed, from the specific sources needed:
- Port 443 from 0.0.0.0/0 (HTTPS)
- Port 5000 from ALB security group only
- Port 27017 from app security group only (never from internet)

---

## 6. Not Setting TTL Appropriately Before DNS Migration

**Mistake:** Migrating a domain to AWS Route 53 without lowering TTL first.

**Problem:** Old records are cached for hours at the original TTL (sometimes 86400 = 24hr). Traffic continues going to old servers.

**Fix:** Before migration:
1. Lower TTL to 60 seconds on existing records
2. Wait 24+ hours (for old caches to expire)
3. Migrate to Route 53
4. Set new TTL (300-3600 for A records, 86400 for stable CNAME)
