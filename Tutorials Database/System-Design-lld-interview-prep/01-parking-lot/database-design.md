# Parking Lot — Database Design

## SQL Design (Postgres) — Recommended

Postgres is the right default: spot allocation needs row-level CAS (`UPDATE ... WHERE status='AVAILABLE'`) and tickets+payments need ACID transactions.

### Tables

```sql
CREATE TABLE lots (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    address         TEXT NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE floors (
    id              SERIAL PRIMARY KEY,
    lot_id          TEXT NOT NULL REFERENCES lots(id),
    floor_number    INT NOT NULL,
    UNIQUE (lot_id, floor_number)
);

CREATE TYPE spot_type AS ENUM ('MOTORCYCLE', 'COMPACT', 'LARGE', 'ELECTRIC');
CREATE TYPE spot_status AS ENUM ('AVAILABLE', 'RESERVED', 'OCCUPIED', 'OUT_OF_SERVICE');

CREATE TABLE spots (
    id              TEXT PRIMARY KEY,           -- e.g. F2-COMP-014
    floor_id        INT NOT NULL REFERENCES floors(id),
    spot_type       spot_type NOT NULL,
    status          spot_status NOT NULL DEFAULT 'AVAILABLE',
    reserved_at     TIMESTAMPTZ,
    current_ticket  TEXT,                       -- nullable; set on RESERVED/OCCUPIED
    version         BIGINT NOT NULL DEFAULT 0   -- optimistic-lock token
);

CREATE INDEX spots_status_type_floor ON spots(floor_id, spot_type, status);
CREATE INDEX spots_reserved_at ON spots(reserved_at) WHERE status='RESERVED';

CREATE TYPE ticket_status AS ENUM ('ACTIVE', 'PAID', 'LOST', 'LOST_PAID', 'CANCELLED');

CREATE TABLE vehicles (
    license_plate   TEXT PRIMARY KEY,
    vehicle_type    TEXT NOT NULL
);

CREATE TABLE tickets (
    id              TEXT PRIMARY KEY,           -- ULID
    lot_id          TEXT NOT NULL REFERENCES lots(id),
    spot_id         TEXT NOT NULL REFERENCES spots(id),
    license_plate   TEXT NOT NULL REFERENCES vehicles(license_plate),
    entry_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    exit_at         TIMESTAMPTZ,
    status          ticket_status NOT NULL DEFAULT 'ACTIVE',
    fee_amount      NUMERIC(12,2),
    currency        CHAR(3),
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX tickets_lot_status ON tickets(lot_id, status);
CREATE INDEX tickets_plate_status ON tickets(license_plate, status);
CREATE INDEX tickets_entry_at_brin ON tickets USING BRIN (entry_at);

CREATE TYPE payment_method AS ENUM ('CASH', 'CARD', 'UPI', 'WALLET');
CREATE TYPE payment_status AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED');

CREATE TABLE payments (
    id              TEXT PRIMARY KEY,
    ticket_id       TEXT NOT NULL REFERENCES tickets(id),
    amount          NUMERIC(12,2) NOT NULL,
    currency        CHAR(3) NOT NULL,
    method          payment_method NOT NULL,
    status          payment_status NOT NULL,
    provider_ref    TEXT,                       -- PSP id
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX payments_ticket_succeeded
    ON payments(ticket_id) WHERE status='SUCCEEDED';

CREATE TABLE idempotency_keys (
    key             TEXT PRIMARY KEY,
    gate_id         TEXT NOT NULL,
    request_hash    TEXT NOT NULL,
    response_body   JSONB NOT NULL,
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX idempotency_keys_created ON idempotency_keys(created_at);
```

### Index Rationale

- **`spots_status_type_floor`** powers the allocation query: `WHERE floor_id IN (...) AND spot_type=? AND status='AVAILABLE' LIMIT 1`.
- **`spots_reserved_at`** is a partial index used only by the reservation sweeper — small and fast.
- **`tickets_plate_status`** powers the lost-ticket lookup.
- **`tickets_entry_at_brin`** is BRIN because tickets are append-mostly with monotonically increasing `entry_at`; BRIN gives huge index size savings vs. B-tree.
- **`payments_ticket_succeeded`** unique partial index enforces "at most one successful payment per ticket" at the DB level.

### Allocation Query (Atomic CAS)

```sql
WITH candidate AS (
    SELECT id FROM spots
    WHERE floor_id = ANY($1::int[])
      AND spot_type = $2
      AND status = 'AVAILABLE'
    ORDER BY id
    LIMIT 1
    FOR UPDATE SKIP LOCKED
)
UPDATE spots
SET status = 'RESERVED',
    reserved_at = now(),
    current_ticket = $3,
    version = version + 1
FROM candidate
WHERE spots.id = candidate.id
RETURNING spots.id;
```

If the `RETURNING` clause is empty, the lot has no compatible spot and the API responds `409 LOT_FULL`.

### Exit Transaction

```sql
BEGIN;
  UPDATE tickets
     SET status = 'PAID', exit_at = now(), fee_amount = $2, currency = $3
   WHERE id = $1 AND status = 'ACTIVE';
  -- if 0 rows: ROLLBACK and return 409 TICKET_NOT_ACTIVE

  UPDATE spots
     SET status = 'AVAILABLE', current_ticket = NULL, version = version + 1
   WHERE current_ticket = $1;

  INSERT INTO payments (id, ticket_id, amount, currency, method, status, provider_ref)
  VALUES ($4, $1, $2, $3, $5, 'SUCCEEDED', $6);
COMMIT;
```

### Normalization

3NF for the operational tables. `vehicles` is its own table mainly because plates are queried independently (lost-ticket lookup) — denormalizing into `tickets` would still work but slows that flow.

---

## NoSQL Design (DynamoDB) — Alternative

Use only if a Postgres dependency is undesirable (e.g., an existing AWS-native stack). DynamoDB's conditional writes give the same CAS semantics.

### Table: `parking`

Single-table design — common for DynamoDB.

| PK | SK | Attributes |
|---|---|---|
| `LOT#{lotId}` | `META` | `name`, `address` |
| `LOT#{lotId}` | `FLOOR#{floorNumber}` | `floorId`, `spotCount` |
| `LOT#{lotId}` | `SPOT#{spotId}` | `spotType`, `status`, `reservedAt`, `currentTicket`, `version` |
| `LOT#{lotId}` | `TICKET#{ticketId}` | `licensePlate`, `spotId`, `entryAt`, `status`, `fee` |
| `LOT#{lotId}` | `PAYMENT#{paymentId}` | `ticketId`, `amount`, `method`, `status` |

### GSI 1 — Lost Ticket Lookup

- `GSI1PK = LOT#{lotId}#PLATE#{plate}`
- `GSI1SK = TICKET#{status}#{entryAt}` (sparse index — only `ACTIVE` tickets indexed)

### Allocation (Conditional Write)

```js
UpdateItem({
  Key: { PK: `LOT#${lotId}`, SK: `SPOT#${spotId}` },
  UpdateExpression: "SET #s = :reserved, reservedAt = :now, currentTicket = :tid, version = version + :one",
  ConditionExpression: "#s = :available AND spotType = :type",
  ExpressionAttributeNames: { "#s": "status" },
  ExpressionAttributeValues: {
    ":available": "AVAILABLE", ":reserved": "RESERVED",
    ":now": Date.now(), ":tid": ticketId, ":one": 1, ":type": spotType
  }
});
```

Allocator first does a `Query` for `status=AVAILABLE AND spotType=...` (via GSI on `(status, spotType)`), then attempts `UpdateItem` with the condition; on `ConditionalCheckFailedException` it retries with the next candidate.

### Embedding vs. Referencing

- **Embed**: floor-level aggregates (counts per type) — denormalize into the `LOT#{lotId}#META` item and update via atomic `ADD`.
- **Reference**: tickets reference spot IDs; spots are not embedded into tickets because spot state changes after the ticket is closed.

### Pros (DynamoDB)
- Fully managed, predictable latency at any scale.
- Pay-per-request pricing fits bursty traffic.
- Conditional writes natively support CAS.

### Cons (DynamoDB)
- Multi-item transactions cost 2× the writes.
- Aggregate queries (lot-wide availability) require a stream → Lambda → counter pattern.
- No JOINs; lost-ticket lookup needs an explicit GSI.
- Single-region by default; multi-region adds a global tables surcharge.

---

## When to Choose Which

| If... | Use |
|---|---|
| One operator, < 50 lots, in-house ops team | **Postgres**. CAS and transactions are free. |
| AWS-native stack, multi-region from day 1 | **DynamoDB**. Single-table + streams. |
| Heavy analytical reporting | **Postgres** + read replica + dbt. |
| Sub-10 ms p99 reads, very high throughput | **DynamoDB** or Postgres + Redis. |

For interview purposes, default to Postgres and articulate the CAS + transactional path; mention DynamoDB as a "what if AWS-native?" follow-up.
