# Project 05: SaaSKit — Multi-Tenant SaaS Platform

The hardest pattern in MERN development: building software that serves multiple independent organizations (tenants) from one codebase.

## What "Multi-Tenant" Means

```
Single codebase, single deployment.
Each tenant (organization) has their own:
  - Data isolation (can't see other tenants' data)
  - Custom subdomain (acme.myapp.com, globex.myapp.com)
  - Branding (logo, colors)
  - Feature flags / plan limits (Starter vs Pro vs Enterprise)
  - User management (each org has their own users + roles)
```

## Tenant Isolation Strategies

### Strategy 1: Row-Level Isolation (Simplest, our approach)
```sql
-- Every table has tenant_id
SELECT * FROM projects WHERE tenant_id = $1 AND id = $2;

-- RLS policy (PostgreSQL Row Level Security)
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_setting('app.current_tenant')::uuid);

-- In your Node.js DB pool:
async function withTenant(tenantId, callback) {
  const client = await pool.connect();
  await client.query(`SET LOCAL app.current_tenant = '${tenantId}'`);
  return callback(client);
}
```

**Pros:** Simple, single database. **Cons:** Bugs can leak cross-tenant data if you forget `WHERE tenant_id = ?`.

### Strategy 2: Schema-Per-Tenant (Medium complexity)
Each tenant gets their own PostgreSQL schema (`acme.projects`, `globex.projects`).
**Pros:** Strong isolation, easy per-tenant backups. **Cons:** Migration complexity, schema proliferation at scale.

### Strategy 3: Database-Per-Tenant (Enterprise)
Each tenant gets their own RDS instance.
**Pros:** Maximum isolation, compliance-friendly. **Cons:** Very expensive (each DB = $30+/month minimum).

## Architecture

```
*.myapp.com (wildcard DNS → CloudFront)
         │
         ▼
  ┌─────────────────────────────┐
  │        CloudFront           │
  │  Viewer Request Function:   │
  │  extract subdomain →        │
  │  forward as header          │
  └─────────────┬───────────────┘
                │
          ALB → ECS (API)
                │
  ┌─────────────▼───────────────────────────────┐
  │           Tenant Resolution Middleware       │
  │                                             │
  │  1. Extract tenant from:                    │
  │     - Subdomain: acme.myapp.com             │
  │     - Header: X-Tenant-ID                   │
  │     - JWT claim: tenant_id                  │
  │                                             │
  │  2. Load tenant config from Redis cache     │
  │     (or DB on miss)                         │
  │                                             │
  │  3. Attach to req.tenant                    │
  │  4. All DB queries auto-scoped to tenant    │
  └─────────────────────────────────────────────┘
```

## Cognito Multi-Tenant Setup

Each tenant gets their own Cognito User Pool (strong isolation) or shared User Pool with tenant_id as a custom attribute.

**Shared User Pool approach (recommended for startups):**
```javascript
// When registering a user:
await cognito.send(new SignUpCommand({
  ClientId: process.env.COGNITO_CLIENT_ID,
  Username: email,
  Password: password,
  UserAttributes: [
    { Name: 'email', Value: email },
    { Name: 'custom:tenant_id', Value: tenantId },
    { Name: 'custom:role', Value: 'member' },
  ],
}));

// In authenticate middleware:
const payload = await jwtVerifier.verify(token);
req.user = {
  id: payload.sub,
  email: payload.email,
  tenantId: payload['custom:tenant_id'],
  role: payload['custom:role'],
};
```

## Custom Subdomain Routing (Route 53 + CloudFront)

```hcl
# Wildcard certificate (must be in us-east-1 for CloudFront)
resource "aws_acm_certificate" "wildcard" {
  provider          = aws.us_east_1
  domain_name       = "*.${var.domain}"
  validation_method = "DNS"
}

# CloudFront distribution accepts *.myapp.com
resource "aws_cloudfront_distribution" "main" {
  aliases = ["*.${var.domain}", var.domain]
  viewer_certificate {
    acm_certificate_arn = aws_acm_certificate.wildcard.arn
    ssl_support_method  = "sni-only"
  }

  # CloudFront Function to extract subdomain and pass as header
  function_association {
    event_type   = "viewer-request"
    function_arn = aws_cloudfront_function.tenant_header.arn
  }
}

resource "aws_cloudfront_function" "tenant_header" {
  name    = "extract-tenant-header"
  runtime = "cloudfront-js-2.0"
  code    = <<-EOF
    function handler(event) {
      var host = event.request.headers.host.value;
      var subdomain = host.split('.')[0];
      // Pass tenant subdomain to origin
      event.request.headers['x-tenant-subdomain'] = { value: subdomain };
      return event.request;
    }
  EOF
}
```

## Tenant Resolution Middleware

```javascript
// middleware/tenantMiddleware.js
const { createClient } = require('redis');

const redis = createClient({ url: process.env.REDIS_URL });

async function tenantMiddleware(req, res, next) {
  try {
    // Extract tenant identifier
    const subdomain = req.headers['x-tenant-subdomain'];
    const tenantIdFromHeader = req.headers['x-tenant-id'];

    const tenantIdentifier = subdomain || tenantIdFromHeader;
    if (!tenantIdentifier || tenantIdentifier === 'www' || tenantIdentifier === 'app') {
      return next(); // Public routes
    }

    // Cache lookup first (Redis)
    const cacheKey = `tenant:${tenantIdentifier}`;
    let tenant = null;

    const cached = await redis.get(cacheKey);
    if (cached) {
      tenant = JSON.parse(cached);
    } else {
      // DB lookup
      tenant = await pool.query(
        `SELECT id, name, subdomain, plan, features, active
         FROM tenants WHERE subdomain = $1 OR id = $2`,
        [tenantIdentifier, tenantIdentifier]
      ).then(r => r.rows[0]);

      if (!tenant) {
        return res.status(404).json({ error: 'Organization not found' });
      }

      // Cache for 5 minutes
      await redis.setEx(cacheKey, 300, JSON.stringify(tenant));
    }

    if (!tenant.active) {
      return res.status(403).json({ error: 'Organization account is suspended' });
    }

    req.tenant = tenant;
    next();
  } catch (error) {
    next(error);
  }
}

// Usage: app.use(tenantMiddleware)
// Then in controllers:
// Project.findAll({ where: { tenantId: req.tenant.id } })
```

## Feature Flags / Plan Enforcement

```javascript
// middleware/planLimits.js
const PLAN_LIMITS = {
  starter: { maxUsers: 5,  maxProjects: 3,   maxStorage: '1GB',  features: [] },
  pro:     { maxUsers: 25, maxProjects: 50,  maxStorage: '50GB', features: ['analytics', 'api_access'] },
  enterprise: { maxUsers: Infinity, maxProjects: Infinity, maxStorage: '1TB', features: ['analytics', 'api_access', 'sso', 'audit_log'] },
};

function requireFeature(featureName) {
  return (req, res, next) => {
    const plan = req.tenant?.plan || 'starter';
    const limits = PLAN_LIMITS[plan];

    if (!limits.features.includes(featureName)) {
      return res.status(403).json({
        error: `${featureName} requires Pro plan or above`,
        currentPlan: plan,
        upgradeUrl: `https://myapp.com/pricing`,
      });
    }
    next();
  };
}

// Usage:
// router.get('/analytics', requireFeature('analytics'), analyticsController);
```

## Database Schema

```sql
CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  subdomain VARCHAR(100) UNIQUE NOT NULL,
  plan VARCHAR(50) DEFAULT 'starter',
  features JSONB DEFAULT '[]',
  active BOOLEAN DEFAULT true,
  stripe_customer_id VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) NOT NULL,
  cognito_sub VARCHAR(255) UNIQUE,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(50) DEFAULT 'member',  -- owner, admin, member
  UNIQUE(tenant_id, email)
);

-- All tenant data tables include tenant_id
CREATE TABLE projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID REFERENCES tenants(id) NOT NULL,
  name VARCHAR(255) NOT NULL,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_projects_tenant ON projects(tenant_id);

-- Enable Row Level Security
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON projects
  USING (tenant_id = current_setting('app.current_tenant', true)::uuid);
```

## Stripe Subscription Integration

```javascript
// webhooks/stripe.js — handle plan changes
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

router.post('/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    let event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    } catch (err) {
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    switch (event.type) {
      case 'customer.subscription.updated': {
        const sub = event.data.object;
        const planName = sub.items.data[0].price.lookup_key; // 'starter', 'pro', 'enterprise'
        await pool.query(
          'UPDATE tenants SET plan = $1 WHERE stripe_customer_id = $2',
          [planName, sub.customer]
        );
        // Invalidate tenant cache
        await redis.del(`tenant:${sub.customer}`);
        break;
      }
      case 'customer.subscription.deleted': {
        const sub = event.data.object;
        await pool.query(
          "UPDATE tenants SET plan = 'starter', active = true WHERE stripe_customer_id = $1",
          [sub.customer]
        );
        break;
      }
    }

    res.json({ received: true });
  }
);
```

## Production Checklist

- [ ] Every DB query includes `WHERE tenant_id = req.tenant.id` — audit this carefully
- [ ] PostgreSQL Row Level Security as defense-in-depth
- [ ] Subdomain validation (alphanumeric only, no reserved names like `www`, `api`, `app`)
- [ ] Tenant config cached in Redis (5 min TTL) — don't DB-query on every request
- [ ] Rate limits applied per-tenant, not globally
- [ ] Stripe webhook signature verified
- [ ] Plan limits enforced at API layer (not just frontend)
- [ ] Audit log for sensitive actions (delete user, change plan, export data)
- [ ] GDPR: tenant data deletion endpoint (cascade delete all tenant rows)
