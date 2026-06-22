# Shopping Cart — Database Design

## SQL (Postgres) — Recommended

```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    region TEXT NOT NULL,
    default_currency CHAR(3) NOT NULL
);

CREATE TYPE cart_state AS ENUM ('ACTIVE','CHECKING_OUT','RESERVED','ORDERED','ABANDONED');

CREATE TABLE carts (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    guest_cookie TEXT,
    state cart_state NOT NULL DEFAULT 'ACTIVE',
    currency CHAR(3) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    hold_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE UNIQUE INDEX carts_user_active ON carts(user_id) WHERE state IN ('ACTIVE','CHECKING_OUT','RESERVED') AND user_id IS NOT NULL;
CREATE INDEX carts_guest_cookie ON carts(guest_cookie) WHERE guest_cookie IS NOT NULL;

CREATE TABLE cart_items (
    cart_id TEXT REFERENCES carts(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL,
    variant_id TEXT,
    qty INT NOT NULL CHECK (qty > 0),
    snapshot_price_minor BIGINT,        -- price at last add/update
    metadata JSONB,
    PRIMARY KEY (cart_id, product_id, variant_id)
);
CREATE INDEX cart_items_product ON cart_items(product_id);

CREATE TABLE cart_coupons (
    cart_id TEXT REFERENCES carts(id) ON DELETE CASCADE,
    code TEXT,
    applied_at TIMESTAMPTZ DEFAULT now(),
    PRIMARY KEY (cart_id, code)
);

CREATE TYPE coupon_type AS ENUM ('PERCENT','FLAT','FREE_SHIPPING','BUY_X_GET_Y');

CREATE TABLE coupons (
    code TEXT PRIMARY KEY,
    type coupon_type NOT NULL,
    value NUMERIC(12,2),
    min_order_minor BIGINT,
    max_discount_minor BIGINT,
    combinable BOOLEAN DEFAULT TRUE,
    valid_from TIMESTAMPTZ,
    valid_to TIMESTAMPTZ,
    usage_limit INT,
    used INT NOT NULL DEFAULT 0,
    region TEXT,
    product_eligibility JSONB             -- e.g. {"categories":["electronics"]}
);

-- Inventory hold (often a separate service, but shown here)
CREATE TABLE inventory_holds (
    id TEXT PRIMARY KEY,
    cart_id TEXT,
    expires_at TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE'
);

CREATE TABLE inventory_hold_items (
    hold_id TEXT REFERENCES inventory_holds(id) ON DELETE CASCADE,
    product_id TEXT, variant_id TEXT, qty INT,
    PRIMARY KEY (hold_id, product_id, variant_id)
);

-- Materialized inventory counter (atomic decrement target)
CREATE TABLE inventory (
    product_id TEXT, variant_id TEXT,
    available INT NOT NULL DEFAULT 0,
    held INT NOT NULL DEFAULT 0,
    version BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (product_id, variant_id)
);

-- Orders
CREATE TYPE order_status AS ENUM ('CREATED','PAID','SHIPPED','DELIVERED','CANCELLED','REFUNDED');
CREATE TABLE orders (
    id TEXT PRIMARY KEY,
    cart_id TEXT,
    user_id TEXT,
    status order_status NOT NULL,
    snapshot JSONB NOT NULL,    -- frozen PricedCart at checkout
    grand_total_minor BIGINT,
    currency CHAR(3),
    payment_intent_id TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX orders_user_created ON orders(user_id, created_at DESC);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Optimistic Cart Update

```sql
UPDATE carts SET version = version + 1, updated_at = now() WHERE id = $1 AND version = $2;
-- if rowcount = 0 → 409 CART_CONFLICT
```

### Inventory Hold (CAS)

```sql
UPDATE inventory
SET available = available - $1, held = held + $1, version = version + 1
WHERE product_id = $2 AND variant_id = $3 AND available >= $1;
-- 0 rows → stockout
```

### Coupon Usage CAS

```sql
UPDATE coupons SET used = used + 1
WHERE code = $1 AND (usage_limit IS NULL OR used < usage_limit);
-- 0 rows → exhausted
```

### Index Rationale

- `carts_user_active` partial unique → at most one open cart per user.
- `inventory(product_id, variant_id)` PK is the lock target.
- `orders_user_created` powers "my orders" page.

## NoSQL (DynamoDB) — Alternative

Single-table:
| PK | SK | Type |
|---|---|---|
| `USER#{userId}` | `CART` | Cart header |
| `USER#{userId}` | `CART#ITEM#{sku}` | Cart item |
| `USER#{userId}` | `CART#COUPON#{code}` | Applied coupon |
| `USER#{userId}` | `ORDER#{ts}#{orderId}` | Order |
| `COUPON#{code}` | `META` | Coupon definition |
| `INV#{sku}` | `META` | Inventory counter (CAS via UpdateExpression) |

### Pros / Cons

| | Pros | Cons |
|---|---|---|
| Postgres | Rich queries, JOINs for analytics, mature ORM tooling | Vertical limits |
| DynamoDB | Low-latency at any scale; per-user shard | Limited aggregation; multi-item write costs |

E-commerce data tends to be **per-user** access pattern — DynamoDB shines. Many production e-commerce sites use a hybrid: DynamoDB for cart/order, Postgres for catalog & analytics.
