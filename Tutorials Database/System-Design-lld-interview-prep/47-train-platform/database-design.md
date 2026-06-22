# Train — DB

```sql
CREATE TABLE trains (number TEXT PRIMARY KEY, name TEXT);
CREATE TABLE station_stops (train_no TEXT, station TEXT, day_offset INT, arr TIME, dep TIME, PRIMARY KEY (train_no, day_offset, station));

CREATE TABLE inventory (
  train_no TEXT, date DATE, class_code TEXT,
  authorized INT, confirmed INT DEFAULT 0,
  rac_limit INT DEFAULT 0, rac_used INT DEFAULT 0,
  wl_limit INT, wl_count INT DEFAULT 0,
  version BIGINT DEFAULT 0,
  PRIMARY KEY (train_no, date, class_code)
);

CREATE TABLE bookings (
  pnr TEXT PRIMARY KEY,
  train_no TEXT, date DATE, class_code TEXT,
  passengers JSONB, status TEXT, wl_position INT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX bk_wl ON bookings(train_no, date, class_code, wl_position) WHERE status='WL';
```
