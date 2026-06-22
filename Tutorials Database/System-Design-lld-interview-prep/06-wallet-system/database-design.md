# Wallet System — Database Design

Postgres is the canonical choice — strict ACID is the central requirement.

## SQL Design (Postgres)

```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    kyc_status TEXT NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TYPE wallet_status AS ENUM ('ACTIVE','FROZEN','CLOSED');
CREATE TABLE wallets (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    status wallet_status NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE UNIQUE INDEX wallets_one_per_user ON wallets(user_id) WHERE status <> 'CLOSED';

CREATE TYPE account_type AS ENUM ('USER','MERCHANT','SYSTEM_PENDING_HOLDS','SYSTEM_FX_REVENUE','SYSTEM_CLEARING');

CREATE TABLE accounts (
    id TEXT PRIMARY KEY,
    wallet_id TEXT REFERENCES wallets(id),
    type account_type NOT NULL DEFAULT 'USER',
    currency CHAR(3) NOT NULL,
    balance_minor BIGINT NOT NULL DEFAULT 0,
    held_minor BIGINT NOT NULL DEFAULT 0,
    available_minor BIGINT GENERATED ALWAYS AS (balance_minor - held_minor) STORED,
    version BIGINT NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    UNIQUE (wallet_id, currency)
);
CREATE INDEX accounts_wallet ON accounts(wallet_id);

CREATE TYPE txn_type AS ENUM ('TOPUP','TRANSFER','PAY','WITHDRAW','REFUND','FX','HOLD','CAPTURE','RELEASE');
CREATE TYPE txn_status AS ENUM ('PENDING','SUCCEEDED','FAILED','REVERSED');

CREATE TABLE transactions (
    id TEXT PRIMARY KEY,
    type txn_type NOT NULL,
    status txn_status NOT NULL,
    amount_minor BIGINT NOT NULL,
    currency CHAR(3) NOT NULL,
    initiated_by TEXT REFERENCES users(id),
    idempotency_key TEXT NOT NULL,
    rail_ref TEXT,
    parent_txn_id TEXT,   -- for refunds/reversals
    metadata JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE UNIQUE INDEX txn_idempotency ON transactions(idempotency_key);
CREATE INDEX txn_user_time ON transactions(initiated_by, created_at DESC);
CREATE INDEX txn_status_time ON transactions(status, created_at DESC);
CREATE INDEX txn_parent ON transactions(parent_txn_id) WHERE parent_txn_id IS NOT NULL;

CREATE TYPE entry_dir AS ENUM ('DEBIT','CREDIT');

CREATE TABLE ledger_entries (
    id BIGSERIAL PRIMARY KEY,
    transaction_id TEXT REFERENCES transactions(id),
    account_id TEXT REFERENCES accounts(id),
    direction entry_dir NOT NULL,
    amount_minor BIGINT NOT NULL,
    currency CHAR(3) NOT NULL,
    balance_after_minor BIGINT,
    posted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ledger_acct_time ON ledger_entries(account_id, posted_at DESC);
CREATE INDEX ledger_txn ON ledger_entries(transaction_id);
CREATE INDEX ledger_time_brin ON ledger_entries USING BRIN (posted_at);

CREATE TYPE hold_status AS ENUM ('ACTIVE','CAPTURED','RELEASED','EXPIRED');

CREATE TABLE holds (
    id TEXT PRIMARY KEY,
    account_id TEXT REFERENCES accounts(id),
    amount_minor BIGINT NOT NULL,
    captured_minor BIGINT NOT NULL DEFAULT 0,
    status hold_status NOT NULL DEFAULT 'ACTIVE',
    expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX holds_account_active ON holds(account_id, status);
CREATE INDEX holds_expiry ON holds(expires_at) WHERE status='ACTIVE';

CREATE TABLE payment_methods (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES users(id),
    type TEXT NOT NULL,        -- BANK, CARD, UPI
    masked TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    rail_token TEXT,           -- tokenized at PSP (no card data here)
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE fx_rates (
    from_ccy CHAR(3), to_ccy CHAR(3),
    rate NUMERIC(18,8),
    as_of TIMESTAMPTZ,
    PRIMARY KEY (from_ccy, to_ccy, as_of)
);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    transaction_id TEXT,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE outbox_events (
    id BIGSERIAL PRIMARY KEY,
    type TEXT,
    aggregate_id TEXT,
    payload JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_unpublished ON outbox_events(created_at) WHERE published_at IS NULL;
```

## Critical Transactions

### Transfer (Same Shard)

```sql
BEGIN;
  -- Lock in canonical order (smaller id first) to prevent deadlock
  SELECT id, balance_minor FROM accounts
   WHERE id IN ($from, $to)
   ORDER BY id FOR UPDATE;

  -- Check funds
  IF (SELECT balance_minor - held_minor FROM accounts WHERE id = $from) < $amount THEN
    ROLLBACK; RAISE 'INSUFFICIENT_FUNDS';
  END IF;

  INSERT INTO transactions (id, type, status, amount_minor, currency, initiated_by, idempotency_key)
  VALUES ($txnId, 'TRANSFER', 'SUCCEEDED', $amount, $ccy, $user, $idem);

  INSERT INTO ledger_entries (transaction_id, account_id, direction, amount_minor, currency)
  VALUES ($txnId, $from, 'DEBIT', $amount, $ccy),
         ($txnId, $to,   'CREDIT', $amount, $ccy);

  UPDATE accounts SET balance_minor = balance_minor - $amount, version = version + 1
   WHERE id = $from;
  UPDATE accounts SET balance_minor = balance_minor + $amount, version = version + 1
   WHERE id = $to;

  INSERT INTO outbox_events (type, aggregate_id, payload)
  VALUES ('TransactionSucceeded', $txnId, ...);
COMMIT;
```

### Idempotency Insert First (recommended)

```sql
-- Try to lock the key
INSERT INTO idempotency_keys (key, user_id) VALUES ($1, $2)
ON CONFLICT (key) DO NOTHING RETURNING key;
-- If no row returned, replay path: load stored response.
```

## Indexes Rationale

- `ledger_acct_time` powers statement scrolls.
- `ledger_time_brin` is BRIN — perfect for huge append-only tables ordered by time.
- `txn_idempotency` UNIQUE blocks duplicate writes at the DB layer.
- `holds_expiry` partial index covers the TTL sweeper.

## Normalization

3NF. The double-entry ledger is normalized: one row per entry. Materialized balance on `accounts` is intentional denormalization, reconciled nightly.

## NoSQL (DynamoDB) — Alternative

Possible but uncommon for wallets — transactions over multiple items cost 2× WCU, and reconciliation becomes harder.

If chosen:
- `WALLET#{wid}` PK with `SK=ACCOUNT#{ccy}` for accounts.
- `TXN#{id}` for transactions and a `GSI` `LEDGER#{accountId}#{ts}` for statement scans.
- `TransactWriteItems` for atomic debit+credit.

Pros: low-latency, AWS-native. Cons: SCAN-heavy analytics; harder finance reporting.

## Sharding

- Shard `wallets`, `accounts`, `ledger_entries` by `wallet_id`.
- `transactions` follows the from-account's shard; cross-shard transfers use saga.
- `idempotency_keys` is global (small + read-heavy at write path); can be a separate Postgres cluster.

## Retention

- Ledger entries: 7 years (regulatory). Move > 18 months to cold tier (BRIN + partitioning).
- Transactions: same retention.
- Idempotency keys: 24 h hot; archive for forensics.
