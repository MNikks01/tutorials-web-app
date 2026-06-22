# Module 13: Migration Guides

## Architecture 1 → 2: EC2 Single to EC2 HA (Add Load Balancer)

**When:** Your single EC2 instance is a single point of failure, or you're experiencing traffic > 500 req/min.

**Time:** 2-4 hours. **Downtime:** ~5 minutes for DNS cutover.

### Steps

1. **Snapshot current EC2:**
   ```bash
   aws ec2 create-snapshot --volume-id vol-xxx --description "pre-migration-backup"
   ```

2. **Create AMI from current instance:**
   ```bash
   aws ec2 create-image \
     --instance-id i-xxx \
     --name "mern-api-$(date +%Y%m%d)" \
     --no-reboot
   ```

3. **Create a VPC if using default VPC:**
   Run `terraform/startup/main.tf` → already has proper VPC. Or create subnets in your existing VPC.

4. **Create second EC2 from AMI:**
   ```bash
   aws ec2 run-instances \
     --image-id ami-xxx \   # Your custom AMI
     --instance-type t3.small \
     --subnet-id subnet-yyy  # Different AZ from original
   ```

5. **Create ALB:**
   - Create Application Load Balancer in public subnets
   - Create target group (port 5000)
   - Register both EC2s in the target group
   - Add HTTPS listener with your ACM certificate

6. **Verify both instances are healthy in target group**

7. **Update Route 53:** Change `api.yourdomain.com` from EC2 Elastic IP → ALB Alias record

8. **Monitor for 30 minutes.** If issues, revert DNS to Elastic IP.

9. **Remove Elastic IP** once confident.

---

## Architecture 2 → 3: EC2 to ECS Fargate

**When:** Auto-scaling is needed, you want to stop managing OS patching, or deployments are too manual.

**Time:** 1-2 days. **Downtime:** Zero (ALB stays, just changes targets).

### Steps

1. **Containerize the app:**
   ```bash
   # Write Dockerfile (see Module 10)
   docker build -t mern-api .
   docker run -p 5000:5000 mern-api  # Test locally
   ```

2. **Create ECR repository and push:**
   ```bash
   aws ecr create-repository --repository-name mern-api
   # Tag and push (see Module 10 aws-cli-examples.md)
   ```

3. **Create ECS cluster and task definition** (in parallel to existing EC2):
   ```bash
   # Use high-traffic/main.tf as starting point
   # Point to the same MongoDB/RDS as current EC2
   ```

4. **Create a second target group** for ECS tasks.

5. **Create ECS service** attached to the new target group.

6. **Add new target group as a weighted rule on existing ALB:**
   - 90% → EC2 target group
   - 10% → ECS target group

7. **Monitor ECS logs.** If healthy, shift to 50%/50%, then 100% ECS.

8. **Deregister EC2 from ALB target group.**

9. **Stop EC2** (keep stopped for 1 week as backup, then terminate).

---

## Architecture 3 → 5: Standard to Multi-Tenant SaaS

**When:** You need strict data isolation between customers, per-tenant billing, or custom domain per tenant.

**This is a significant re-architecture.** Plan for 2-4 weeks of development work.

### Database Migration Strategy

**Option A: Shared DB with `tenant_id` column (simplest):**
```sql
-- Add tenant_id to all tables
ALTER TABLE users    ADD COLUMN tenant_id UUID NOT NULL REFERENCES tenants(id);
ALTER TABLE products ADD COLUMN tenant_id UUID NOT NULL REFERENCES tenants(id);

-- Add row-level security
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON users
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
```

**Option B: Separate schema per tenant:**
```sql
-- Each tenant gets their own schema
CREATE SCHEMA tenant_abc123;
SET search_path TO tenant_abc123;
CREATE TABLE users (id SERIAL PRIMARY KEY, ...);
```

**Option C: Separate database per tenant (maximum isolation, expensive):**
- Each tenant gets their own RDS instance
- Tenant onboarding = Terraform apply to create new RDS
- Best for enterprise/regulated industries (HIPAA, SOC 2)

### Cognito Migration

1. Add custom attributes `custom:tenant_id` and `custom:role` to User Pool
2. Create a `pre_token_generation` Lambda trigger that injects `tenant_id` into JWT
3. Update all API middleware to extract `tenant_id` from JWT and use it in DB queries:
   ```javascript
   const tenantId = req.user['custom:tenant_id'];
   const users = await db.collection('users').find({ tenantId }).toArray();
   ```

---

## MongoDB Atlas → AWS DocumentDB Migration

**When:** You want everything inside AWS, need VPC isolation, or Atlas costs are high.

**Warning:** DocumentDB is MongoDB 5.0 compatible but not 100% API-compatible. Test thoroughly.

### Steps

1. **Export from Atlas:**
   ```bash
   mongodump \
     --uri="mongodb+srv://user:pass@cluster.mongodb.net/mydb" \
     --out=/tmp/mongo-dump
   ```

2. **Create DocumentDB cluster** (see Module 05 alternatives)

3. **Import to DocumentDB:**
   ```bash
   mongorestore \
     --uri="mongodb://user:pass@docdb-cluster.us-east-1.docdb.amazonaws.com:27017/mydb?tls=true&tlsCAFile=rds-combined-ca-bundle.pem" \
     /tmp/mongo-dump
   ```

4. **Update connection string** in Secrets Manager.

5. **Test thoroughly** — especially aggregation pipelines (DocumentDB has limited pipeline support).
