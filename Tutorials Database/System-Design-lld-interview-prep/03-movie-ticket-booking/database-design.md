# Movie Ticket Booking — Database Design

## SQL (Postgres) — Recommended

```sql
CREATE TABLE users (
    id              TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    email           TEXT UNIQUE,
    phone           TEXT UNIQUE,
    created_at      TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE cities (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE cinemas (
    id TEXT PRIMARY KEY,
    city_id TEXT NOT NULL REFERENCES cities(id),
    name TEXT NOT NULL,
    location GEOGRAPHY(POINT)
);
CREATE INDEX cinemas_city ON cinemas(city_id);

CREATE TABLE screens (
    id TEXT PRIMARY KEY,
    cinema_id TEXT REFERENCES cinemas(id),
    name TEXT NOT NULL,
    rows INT, cols INT
);

CREATE TYPE seat_category AS ENUM ('REGULAR','PREMIUM','RECLINER','HANDICAP');
CREATE TABLE seats (
    id TEXT PRIMARY KEY,
    screen_id TEXT REFERENCES screens(id),
    row CHAR(2) NOT NULL,
    number INT NOT NULL,
    category seat_category NOT NULL,
    UNIQUE (screen_id, row, number)
);

CREATE TABLE movies (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    language TEXT,
    duration_minutes INT,
    rating TEXT,
    poster_url TEXT,
    released_at DATE
);

CREATE TABLE shows (
    id TEXT PRIMARY KEY,
    movie_id TEXT REFERENCES movies(id),
    screen_id TEXT REFERENCES screens(id),
    start_at TIMESTAMPTZ NOT NULL,
    base_price NUMERIC(10,2) NOT NULL,
    currency CHAR(3) NOT NULL
);
CREATE INDEX shows_start ON shows(start_at);
CREATE INDEX shows_movie_start ON shows(movie_id, start_at);

CREATE TYPE show_seat_status AS ENUM ('AVAILABLE','HELD','BOOKED');

CREATE TABLE show_seats (
    id TEXT PRIMARY KEY,           -- ulid
    show_id TEXT REFERENCES shows(id),
    seat_id TEXT REFERENCES seats(id),
    status show_seat_status NOT NULL DEFAULT 'AVAILABLE',
    held_by TEXT,                  -- userId
    booking_id TEXT,
    hold_expires_at TIMESTAMPTZ,
    price NUMERIC(10,2) NOT NULL,
    version BIGINT NOT NULL DEFAULT 0,
    UNIQUE (show_id, seat_id)
);
CREATE INDEX show_seats_show_status ON show_seats(show_id, status);
CREATE INDEX show_seats_hold_expiry ON show_seats(hold_expires_at) WHERE status='HELD';

CREATE TYPE booking_status AS ENUM ('PENDING_PAYMENT','CONFIRMED','EXPIRED','FAILED','CANCELLED','COMPLETED');

CREATE TABLE bookings (
    id              TEXT PRIMARY KEY,
    user_id         TEXT REFERENCES users(id),
    show_id         TEXT REFERENCES shows(id),
    status          booking_status NOT NULL,
    subtotal        NUMERIC(12,2),
    discount        NUMERIC(12,2),
    tax             NUMERIC(12,2),
    total           NUMERIC(12,2),
    currency        CHAR(3),
    hold_expires_at TIMESTAMPTZ,
    promo_code      TEXT,
    created_at      TIMESTAMPTZ DEFAULT now(),
    updated_at      TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX bookings_user_created ON bookings(user_id, created_at DESC);
CREATE INDEX bookings_show ON bookings(show_id);
CREATE INDEX bookings_pending_expiry ON bookings(hold_expires_at)
    WHERE status='PENDING_PAYMENT';

CREATE TYPE payment_status AS ENUM ('PENDING','SUCCEEDED','FAILED','REFUNDED','PARTIALLY_REFUNDED');
CREATE TABLE payments (
    id              TEXT PRIMARY KEY,
    booking_id      TEXT REFERENCES bookings(id),
    amount          NUMERIC(12,2) NOT NULL,
    currency        CHAR(3),
    method          TEXT,
    status          payment_status NOT NULL,
    provider_intent_id TEXT UNIQUE,
    refunded_amount NUMERIC(12,2) DEFAULT 0,
    created_at      TIMESTAMPTZ DEFAULT now()
);
CREATE UNIQUE INDEX payments_booking_succeeded
    ON payments(booking_id) WHERE status='SUCCEEDED';

CREATE TABLE tickets (
    id              TEXT PRIMARY KEY,
    booking_id      TEXT REFERENCES bookings(id) UNIQUE,
    qr_code         TEXT NOT NULL,
    issued_at       TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    request_hash TEXT NOT NULL,
    response_body JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX idemp_created ON idempotency_keys(created_at);

CREATE TABLE outbox_events (
    id BIGSERIAL PRIMARY KEY,
    aggregate_type TEXT, aggregate_id TEXT,
    type TEXT, payload JSONB,
    created_at TIMESTAMPTZ DEFAULT now(),
    published_at TIMESTAMPTZ
);
CREATE INDEX outbox_unpublished ON outbox_events(created_at) WHERE published_at IS NULL;
```

### Atomic Hold Query

```sql
UPDATE show_seats
SET status='HELD', held_by=$1, hold_expires_at=now()+interval '10 min',
    booking_id=$2, version=version+1
WHERE id = ANY($3::text[])
  AND status='AVAILABLE'
RETURNING id;
```

Application checks `returned_count == requested_count`; if not, rollback the transaction.

### Confirm Query

```sql
UPDATE show_seats
SET status='BOOKED', hold_expires_at=NULL, version=version+1
WHERE booking_id=$1 AND status='HELD' AND held_by=$2;
```

If `rowcount = 0`, hold expired; trigger refund saga.

### Index Rationale

- `show_seats_show_status` powers the layout read with status filter.
- `show_seats_hold_expiry` is partial — only `HELD` rows participate in TTL sweeps.
- `bookings_pending_expiry` partial index — sweeper scans only pending bookings.
- `payments_booking_succeeded` enforces "at most one succeeded payment per booking" at the DB level.

### Normalization

3NF. `show_seats` denormalizes `(showId, seatId)` for fast availability scans — this is the single most important denormalization.

## NoSQL (DynamoDB) — Alternative

Single-table:
| PK | SK | Use |
|---|---|---|
| `CITY#{id}` | `META` | City row |
| `CINEMA#{id}` | `META` | Cinema row |
| `SHOW#{id}` | `META` | Show row |
| `SHOW#{id}` | `SEAT#{seatId}` | ShowSeat (this is the lock target) |
| `BOOKING#{id}` | `META` | Booking row |
| `USER#{id}` | `BOOKING#{ts}#{id}` | User's bookings (paginated) |

### Hold via Conditional Write
```js
TransactWriteItems({
  TransactItems: seatIds.map(id => ({
    Update: {
      Key: { PK: `SHOW#${showId}`, SK: `SEAT#${id}` },
      ConditionExpression: "#s = :avail",
      UpdateExpression: "SET #s=:held, heldBy=:u, holdExpiresAt=:t, version = version + :one",
      ExpressionAttributeNames: { "#s": "status" },
      ExpressionAttributeValues: { ":avail":"AVAILABLE", ":held":"HELD", ":u":userId, ":t":expires, ":one":1 }
    }
  }))
});
```

`TransactWriteItems` is all-or-nothing — perfect for atomic multi-seat holds.

### Pros / Cons

| | Pros | Cons |
|---|---|---|
| Postgres | ACID transactions, rich queries, BRIN/GIN indexes, well-known | Single-region write ceiling |
| DynamoDB | Predictable latency, regional autoscale | 2× WCU cost for transactions; harder analytics |

For most product companies, Postgres is correct. DynamoDB shines when AWS-native + multi-region.
