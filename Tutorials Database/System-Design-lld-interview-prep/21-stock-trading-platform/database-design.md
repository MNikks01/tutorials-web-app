# Stock Trading — Database Design

```sql
CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  opened_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE cash_accounts (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  currency CHAR(3) NOT NULL,
  available_minor BIGINT NOT NULL DEFAULT 0,
  pending_minor BIGINT NOT NULL DEFAULT 0,
  version BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE security_accounts (
  account_id TEXT REFERENCES accounts(id),
  symbol TEXT,
  available_qty NUMERIC(20,4) DEFAULT 0,
  pending_qty NUMERIC(20,4) DEFAULT 0,
  avg_cost_minor BIGINT DEFAULT 0,    -- weighted avg
  version BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (account_id, symbol)
);

CREATE TABLE symbols (
  code TEXT PRIMARY KEY,
  name TEXT, exchange TEXT,
  lot_size INT DEFAULT 1,
  tick_size_minor BIGINT DEFAULT 1
);

CREATE TYPE order_side AS ENUM ('BUY','SELL');
CREATE TYPE order_type AS ENUM ('MARKET','LIMIT','STOP','STOP_LIMIT');
CREATE TYPE order_status AS ENUM ('PENDING_NEW','NEW','PARTIALLY_FILLED','FILLED','CANCELLED','REJECTED','EXPIRED');
CREATE TYPE order_tif AS ENUM ('DAY','GTC','IOC','FOK');

CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  account_id TEXT REFERENCES accounts(id),
  symbol TEXT REFERENCES symbols(code),
  side order_side NOT NULL,
  type order_type NOT NULL,
  qty NUMERIC(20,4) NOT NULL,
  filled_qty NUMERIC(20,4) NOT NULL DEFAULT 0,
  price_minor BIGINT,
  stop_price_minor BIGINT,
  tif order_tif NOT NULL DEFAULT 'DAY',
  status order_status NOT NULL,
  venue TEXT,
  venue_order_id TEXT,
  reserved_cash_minor BIGINT,
  idempotency_key TEXT UNIQUE,
  version BIGINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX orders_account_time ON orders(account_id, created_at DESC);
CREATE INDEX orders_status ON orders(status) WHERE status IN ('NEW','PARTIALLY_FILLED');
CREATE UNIQUE INDEX orders_venue ON orders(venue, venue_order_id) WHERE venue_order_id IS NOT NULL;

CREATE TABLE fills (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  qty NUMERIC(20,4) NOT NULL,
  price_minor BIGINT NOT NULL,
  venue_fill_id TEXT NOT NULL,
  executed_at TIMESTAMPTZ NOT NULL,
  UNIQUE (order_id, venue_fill_id)
);
CREATE INDEX fills_order ON fills(order_id);

CREATE TABLE trades (
  id TEXT PRIMARY KEY,
  order_id TEXT REFERENCES orders(id),
  account_id TEXT REFERENCES accounts(id),
  symbol TEXT, side order_side,
  qty NUMERIC(20,4), price_minor BIGINT,
  status TEXT NOT NULL DEFAULT 'PENDING_SETTLEMENT',
  trade_date DATE, settles_at DATE,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX trades_settle ON trades(settles_at) WHERE status='PENDING_SETTLEMENT';

CREATE TABLE ledger_entries (
  id BIGSERIAL PRIMARY KEY,
  trade_id TEXT, account_id TEXT,
  dimension TEXT NOT NULL CHECK (dimension IN ('CASH','SECURITY')),
  symbol TEXT,
  direction TEXT NOT NULL CHECK (direction IN ('DEBIT','CREDIT')),
  amount_minor BIGINT, qty NUMERIC(20,4),
  posted_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX le_account ON ledger_entries(account_id, posted_at DESC);
```

## Critical Updates

```sql
-- Reserve cash on BUY LIMIT
UPDATE cash_accounts SET available_minor = available_minor - $1, version=version+1
WHERE account_id=$2 AND available_minor >= $1;
```

```sql
-- Idempotent fill insert
INSERT INTO fills (id, order_id, qty, price_minor, venue_fill_id, executed_at)
VALUES (...) ON CONFLICT (order_id, venue_fill_id) DO NOTHING
RETURNING id;
```

## Sharding
- Shard accounts + their orders/fills by account_id.
- Symbols + market data are small, single-shard.

## Retention
- Orders + fills + trades + ledger: 7+ years (regulatory).
- Cold-tier > 18 months.
