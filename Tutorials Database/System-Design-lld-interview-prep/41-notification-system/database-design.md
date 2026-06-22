# Notification System — DB

```sql
CREATE TABLE templates (id TEXT, channel TEXT, locale TEXT, subject TEXT, body TEXT, PRIMARY KEY (id, channel, locale));

CREATE TABLE notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT, template_id TEXT, data JSONB,
  dedup_key TEXT, channels TEXT[],
  scheduled_at TIMESTAMPTZ, status TEXT, created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (user_id, dedup_key)
);

CREATE TABLE preferences (user_id TEXT, channel TEXT, prefs JSONB, dnd_start TIME, dnd_end TIME, tz TEXT, PRIMARY KEY (user_id, channel));

CREATE TABLE delivery_attempts (
  id BIGSERIAL PRIMARY KEY,
  notif_id TEXT, channel TEXT, provider TEXT, provider_msg_id TEXT,
  status TEXT, attempt INT, next_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX da_next_retry ON delivery_attempts(next_retry_at) WHERE status='RETRYING';
```
