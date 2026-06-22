# Splitwise — Database Design

## SQL (Postgres)

```sql
CREATE TABLE users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE,
    default_currency CHAR(3) DEFAULT 'INR',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE groups (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    currency CHAR(3) NOT NULL,
    created_by TEXT REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE TYPE group_role AS ENUM ('OWNER','ADMIN','MEMBER');

CREATE TABLE group_members (
    group_id TEXT REFERENCES groups(id),
    user_id  TEXT REFERENCES users(id),
    role     group_role NOT NULL DEFAULT 'MEMBER',
    joined_at TIMESTAMPTZ DEFAULT now(),
    PRIMARY KEY (group_id, user_id)
);
CREATE INDEX gm_user ON group_members(user_id);

CREATE TYPE split_type AS ENUM ('EQUAL','EXACT','PERCENT','SHARES');

CREATE TABLE expenses (
    id TEXT PRIMARY KEY,
    group_id TEXT REFERENCES groups(id),
    paid_by  TEXT REFERENCES users(id),
    total_minor BIGINT NOT NULL,        -- minor units; INR paise
    currency CHAR(3) NOT NULL,
    split_type split_type NOT NULL,
    description TEXT,
    voided BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX expenses_group_time ON expenses(group_id, created_at DESC);

CREATE TABLE splits (
    expense_id TEXT REFERENCES expenses(id),
    user_id    TEXT REFERENCES users(id),
    share_minor BIGINT NOT NULL,
    PRIMARY KEY (expense_id, user_id)
);

CREATE TABLE settlements (
    id TEXT PRIMARY KEY,
    group_id TEXT REFERENCES groups(id),
    from_user TEXT REFERENCES users(id),
    to_user   TEXT REFERENCES users(id),
    amount_minor BIGINT NOT NULL,
    currency CHAR(3) NOT NULL,
    method TEXT,
    note TEXT,
    settled_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX settlements_group_time ON settlements(group_id, settled_at DESC);

-- Materialized balance: signed amount of from → to.
-- Convention: only positive amounts; if pair flips, delete and insert reverse.
CREATE TABLE balances (
    group_id TEXT REFERENCES groups(id),
    from_user TEXT REFERENCES users(id),
    to_user   TEXT REFERENCES users(id),
    currency  CHAR(3) NOT NULL,
    amount_minor BIGINT NOT NULL DEFAULT 0,
    version   BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (group_id, from_user, to_user, currency)
);

-- Group lock row (for simplification serialization)
CREATE TABLE group_locks (
    group_id TEXT PRIMARY KEY REFERENCES groups(id)
);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    response_body JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Add-Expense Transaction

```sql
BEGIN;
  INSERT INTO expenses (...);
  INSERT INTO splits (...) VALUES ...;
  -- For each non-payer participant
  INSERT INTO balances (group_id, from_user, to_user, currency, amount_minor)
  VALUES ($g, $participant, $payer, $cur, $share)
  ON CONFLICT (group_id, from_user, to_user, currency)
  DO UPDATE SET amount_minor = balances.amount_minor + EXCLUDED.amount_minor,
                version = balances.version + 1;

  -- Optional collapse: if reverse pair has amount > 0, net them out
  -- (kept simple: store both directions until a maintenance job collapses)
COMMIT;
```

### Simplify Query

```sql
SELECT from_user, to_user, amount_minor
FROM balances
WHERE group_id = $1 AND amount_minor > 0 AND currency = $2;
```

Application runs greedy min-cash-flow over this.

### Indexes

- `balances` primary key covers per-group reads.
- `expenses_group_time` for paginated activity feed.
- `settlements_group_time` for settlement history.

### Normalization

3NF for canonical entities. `balances` is intentionally a denormalized materialized view, kept consistent via the transaction above.

## NoSQL (MongoDB)

If document model is preferred:

```js
// groups collection
{ _id: "grp_...", name, currency, members: [{ userId, role }], createdBy, createdAt }

// expenses collection
{ _id: "exp_...", groupId, paidBy, totalMinor, currency, splitType,
  splits: [{ userId, shareMinor }], description, voided, createdAt }

// settlements collection
{ _id: "st_...", groupId, fromUser, toUser, amountMinor, currency, method, note, settledAt }

// balances collection — same shape as Postgres table; document per pair
{ _id: { groupId, fromUser, toUser, currency }, amountMinor, version }
```

Updates use MongoDB transactions on `balances` to keep consistency.

### Embedding vs Referencing

- `members` embedded in group (small array). 
- `splits` embedded in expense (small array bounded by group size).
- `settlements` separate collection (potentially many over time).
- `balances` separate (concurrent updates would conflict if embedded in group doc).

### Pros / Cons

| | Pros | Cons |
|---|---|---|
| Postgres | Strict transactions, JSON when needed | Vertical scaling |
| Mongo | Easier schema evolution, flexible docs | Multi-doc transactions are slower; aggregation harder |

For Splitwise: Postgres wins on transactional balance updates.
