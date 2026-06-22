# Meeting Room Scheduler — Database Design

## SQL (Postgres)

Postgres is the canonical choice — its `tstzrange` + `EXCLUDE` constraints are killer features for double-booking prevention.

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    working_hours_start TIME,
    working_hours_end TIME
);

CREATE TABLE buildings (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    timezone TEXT NOT NULL
);

CREATE TABLE rooms (
    id TEXT PRIMARY KEY,
    building_id TEXT REFERENCES buildings(id),
    name TEXT NOT NULL,
    capacity INT NOT NULL,
    equipment TEXT[] NOT NULL DEFAULT '{}',
    bookable BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX rooms_building ON rooms(building_id);
CREATE INDEX rooms_equipment_gin ON rooms USING GIN (equipment);

CREATE TYPE meeting_status AS ENUM ('SCHEDULED','CANCELLED','COMPLETED');

CREATE TABLE meetings (
    id TEXT PRIMARY KEY,
    series_id TEXT,                              -- = id for the first occurrence; nullable for one-off
    organizer_id TEXT REFERENCES users(id),
    room_id TEXT REFERENCES rooms(id),
    title TEXT NOT NULL,
    description TEXT,
    start_utc TIMESTAMPTZ NOT NULL,
    end_utc TIMESTAMPTZ NOT NULL CHECK (end_utc > start_utc),
    tz TEXT NOT NULL,
    time_range TSTZRANGE GENERATED ALWAYS AS (tstzrange(start_utc, end_utc, '[)')) STORED,
    status meeting_status NOT NULL DEFAULT 'SCHEDULED',
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- THE KEY: no two non-cancelled meetings overlap in the same room
ALTER TABLE meetings ADD CONSTRAINT room_no_double_book
  EXCLUDE USING gist (room_id WITH =, time_range WITH &&)
  WHERE (status <> 'CANCELLED' AND room_id IS NOT NULL);

CREATE INDEX meetings_room_time ON meetings USING GIST (room_id, time_range) WHERE status <> 'CANCELLED';
CREATE INDEX meetings_organizer ON meetings(organizer_id);
CREATE INDEX meetings_series ON meetings(series_id);
CREATE INDEX meetings_start_brin ON meetings USING BRIN (start_utc);

CREATE TYPE rsvp_status AS ENUM ('PENDING','ACCEPTED','DECLINED','TENTATIVE');

CREATE TABLE attendees (
    meeting_id TEXT REFERENCES meetings(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES users(id),
    rsvp rsvp_status NOT NULL DEFAULT 'PENDING',
    is_optional BOOLEAN NOT NULL DEFAULT FALSE,
    PRIMARY KEY (meeting_id, user_id)
);
CREATE INDEX attendees_user ON attendees(user_id);

CREATE TYPE recurrence_freq AS ENUM ('DAILY','WEEKLY','MONTHLY','YEARLY');

CREATE TABLE recurrences (
    series_id TEXT PRIMARY KEY REFERENCES meetings(id),
    freq recurrence_freq NOT NULL,
    interval INT NOT NULL DEFAULT 1,
    by_day TEXT[],            -- e.g. {'MO','TU'}
    by_month_day INT[],
    until_utc TIMESTAMPTZ,
    count INT
);

CREATE TABLE meeting_exceptions (
    series_id TEXT REFERENCES meetings(id),
    original_start_utc TIMESTAMPTZ NOT NULL,
    override_meeting_id TEXT REFERENCES meetings(id),  -- null = skipped
    PRIMARY KEY (series_id, original_start_utc)
);

-- Materialized cache for hot 90-day window
CREATE TABLE meeting_occurrences (
    series_id TEXT REFERENCES meetings(id),
    occurrence_start_utc TIMESTAMPTZ NOT NULL,
    occurrence_end_utc TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (series_id, occurrence_start_utc)
);
CREATE INDEX occ_window ON meeting_occurrences USING BTREE (occurrence_start_utc);

CREATE TABLE idempotency_keys (
    key TEXT PRIMARY KEY,
    user_id TEXT,
    response_body JSONB,
    created_at TIMESTAMPTZ DEFAULT now()
);
```

### Index Rationale

- `meetings_room_time` GIST index makes the EXCLUDE constraint efficient.
- `meetings_start_brin` BRIN — append-mostly, time-ordered.
- `rooms_equipment_gin` for equipment search.
- `attendees_user` powers personal calendar reads.

### Conflict-Detection Query

```sql
SELECT id, title FROM meetings
 WHERE room_id = $1
   AND status <> 'CANCELLED'
   AND time_range && tstzrange($2, $3, '[)');
```

GIST index makes this O(log n + k).

### Slot Suggestion (per attendee busy)

```sql
SELECT m.start_utc, m.end_utc
  FROM attendees a
  JOIN meetings m ON m.id = a.meeting_id
 WHERE a.user_id = $1
   AND m.status <> 'CANCELLED'
   AND m.time_range && tstzrange($2, $3, '[)');
```

Application merges busy intervals across attendees, subtracts from working hours, returns gaps ≥ `durationMinutes`.

## NoSQL (MongoDB)

If chosen:

```js
// meetings
{ _id:"mtg_...", seriesId, organizerId, roomId, title, startUtc, endUtc, tz, status, attendees:[{ userId, rsvp }],
  recurrence: { freq, interval, byDay, until }, exceptions:[{ originalStartUtc, overrideId? }] }
```

Pros: schema flexibility for exceptions and equipment arrays.
Cons: no `EXCLUDE` equivalent — must enforce double-booking in app code with transactions. Higher correctness risk.

For calendar systems, Postgres wins on the EXCLUDE/range types — too good to pass up.

## Sharding

- `meetings`: shard by `building_id` for room-anchored queries; co-locate `attendees` with `meetings`.
- Alternative: shard by `series_id` to keep series + exceptions together.
- Per-user calendar reads are cross-shard; aggregate at the API tier.
