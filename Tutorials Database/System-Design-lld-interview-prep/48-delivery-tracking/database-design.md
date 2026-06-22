# Tracking — DB

```sql
CREATE TABLE shipments (
  id TEXT PRIMARY KEY, tracking_number TEXT UNIQUE,
  origin_addr JSONB, dest_addr JSONB,
  status TEXT, eta TIMESTAMPTZ, current_hub_id TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX ship_track_no ON shipments(tracking_number);

CREATE TABLE scan_events (
  id BIGSERIAL PRIMARY KEY,
  shipment_id TEXT REFERENCES shipments(id),
  external_id TEXT,
  type TEXT, hub_id TEXT, ts TIMESTAMPTZ, notes TEXT,
  UNIQUE (shipment_id, external_id)
);
CREATE INDEX se_ship_time ON scan_events(shipment_id, ts);

CREATE TABLE hubs (id TEXT PRIMARY KEY, name TEXT, location JSONB, tz TEXT);
CREATE TABLE routes (from_hub TEXT, to_hub TEXT, mode TEXT, avg_duration_hours NUMERIC, PRIMARY KEY (from_hub, to_hub, mode));
CREATE TABLE delivery_attempts (shipment_id TEXT, attempt_no INT, ts TIMESTAMPTZ, outcome TEXT, PRIMARY KEY (shipment_id, attempt_no));
```
