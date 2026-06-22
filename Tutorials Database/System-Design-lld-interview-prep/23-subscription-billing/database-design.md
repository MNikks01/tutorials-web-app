# Subscription Billing — Database Design

```sql
CREATE TABLE customers (id TEXT PRIMARY KEY, name TEXT, email TEXT, country CHAR(2), tax_id TEXT);

CREATE TABLE plans (
  id TEXT PRIMARY KEY, name TEXT, price_minor BIGINT,
  currency CHAR(3), interval TEXT CHECK (interval IN ('DAY','WEEK','MONTH','YEAR')),
  interval_count INT DEFAULT 1, trial_days INT DEFAULT 0,
  active BOOLEAN DEFAULT TRUE
);

CREATE TABLE addons (
  id TEXT PRIMARY KEY, name TEXT, price_minor BIGINT,
  recurring BOOLEAN DEFAULT TRUE
);

CREATE TYPE sub_status AS ENUM ('TRIALING','ACTIVE','PAST_DUE','PAUSED','CANCELLED');

CREATE TABLE subscriptions (
  id TEXT PRIMARY KEY,
  customer_id TEXT REFERENCES customers(id),
  plan_id TEXT REFERENCES plans(id),
  status sub_status NOT NULL,
  trial_ends_at TIMESTAMPTZ,
  current_period_start TIMESTAMPTZ NOT NULL,
  current_period_end TIMESTAMPTZ NOT NULL,
  cancel_at TIMESTAMPTZ,
  started_at TIMESTAMPTZ DEFAULT now(),
  idempotency_key TEXT UNIQUE
);
CREATE INDEX sub_due ON subscriptions(current_period_end) WHERE status IN ('ACTIVE','PAST_DUE');

CREATE TABLE subscription_addons (
  sub_id TEXT REFERENCES subscriptions(id) ON DELETE CASCADE,
  addon_id TEXT REFERENCES addons(id),
  qty INT DEFAULT 1,
  PRIMARY KEY (sub_id, addon_id)
);

CREATE TYPE inv_status AS ENUM ('DRAFT','OPEN','PAID','VOID','UNCOLLECTIBLE');

CREATE TABLE invoices (
  id TEXT PRIMARY KEY,
  customer_id TEXT, subscription_id TEXT,
  period_start DATE, period_end DATE,
  subtotal_minor BIGINT, tax_minor BIGINT, credit_minor BIGINT,
  total_minor BIGINT, currency CHAR(3),
  status inv_status NOT NULL,
  due_at TIMESTAMPTZ, paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (subscription_id, period_start)
);
CREATE INDEX inv_cust_time ON invoices(customer_id, created_at DESC);

CREATE TABLE invoice_lines (
  invoice_id TEXT REFERENCES invoices(id) ON DELETE CASCADE,
  line_no INT, type TEXT, description TEXT,
  amount_minor BIGINT, quantity INT,
  PRIMARY KEY (invoice_id, line_no)
);

CREATE TABLE payments (
  id TEXT PRIMARY KEY,
  invoice_id TEXT REFERENCES invoices(id),
  amount_minor BIGINT, status TEXT, provider_ref TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE dunning_attempts (
  id BIGSERIAL PRIMARY KEY,
  invoice_id TEXT REFERENCES invoices(id),
  attempt INT, scheduled_at TIMESTAMPTZ, executed_at TIMESTAMPTZ,
  outcome TEXT
);
```

## Indexes
- `sub_due` partial: renewal job scans only subs near expiry.
- `inv_cust_time` for billing portal.
