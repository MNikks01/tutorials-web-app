# Coupon Management — Database Design

```sql
CREATE TYPE coupon_type AS ENUM ('PERCENT','FLAT','FREE_SHIPPING','BUY_X_GET_Y');
CREATE TYPE coupon_status AS ENUM ('DRAFT','ACTIVE','EXPIRED','EXHAUSTED','DEACTIVATED');

CREATE TABLE coupons (
  code TEXT PRIMARY KEY,
  type coupon_type NOT NULL,
  value NUMERIC(12,4),
  max_discount_minor BIGINT,
  min_order_minor BIGINT,
  combinable BOOLEAN DEFAULT TRUE,
  stack_order INT DEFAULT 0,
  usage_limit INT,
  used INT NOT NULL DEFAULT 0,
  per_user_limit INT,
  valid_from TIMESTAMPTZ,
  valid_to TIMESTAMPTZ,
  status coupon_status NOT NULL DEFAULT 'DRAFT',
  rules JSONB DEFAULT '[]',
  created_by TEXT, created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX coupons_active ON coupons(valid_from, valid_to) WHERE status='ACTIVE';

CREATE TABLE coupon_user_usage (
  code TEXT REFERENCES coupons(code),
  user_id TEXT,
  count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (code, user_id)
);

CREATE TABLE redemptions (
  id TEXT PRIMARY KEY,
  code TEXT REFERENCES coupons(code),
  user_id TEXT, order_id TEXT,
  discount_minor BIGINT,
  reversed BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (code, order_id)
);
CREATE INDEX redemptions_code_time ON redemptions(code, created_at DESC);
CREATE INDEX redemptions_user_time ON redemptions(user_id, created_at DESC);
```

## CAS Queries

```sql
-- Global cap
UPDATE coupons SET used = used + 1
WHERE code = $1 AND (usage_limit IS NULL OR used < usage_limit) AND status='ACTIVE';

-- Per-user cap
INSERT INTO coupon_user_usage (code, user_id, count) VALUES ($1, $2, 1)
ON CONFLICT (code, user_id) DO UPDATE SET count = coupon_user_usage.count + 1
WHERE coupon_user_usage.count < $3;   -- $3 = per_user_limit
```

## Indexes
- `coupons_active` partial for active-coupons sweep.
- `redemptions_user_time` powers per-user usage check.
