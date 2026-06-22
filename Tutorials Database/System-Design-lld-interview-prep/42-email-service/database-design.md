# Email Service — DB

```sql
CREATE TABLE emails (
  id TEXT PRIMARY KEY, account_id TEXT, from_addr TEXT, to_addr TEXT[],
  subject TEXT, message_id TEXT, status TEXT,
  sent_at TIMESTAMPTZ, ip_used TEXT
);
CREATE INDEX emails_acct_time ON emails(account_id, sent_at DESC);

CREATE TABLE suppression_list (
  address TEXT PRIMARY KEY, type TEXT, reason TEXT, added_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE bounce_events (id BIGSERIAL PK, email_id TEXT, type TEXT, reason TEXT, ts TIMESTAMPTZ);
CREATE TABLE complaint_events (id BIGSERIAL PK, email_id TEXT, feedback TEXT, ts TIMESTAMPTZ);
CREATE TABLE open_events (id BIGSERIAL PK, email_id TEXT, ts TIMESTAMPTZ, ua TEXT, ip INET);
CREATE TABLE click_events (id BIGSERIAL PK, email_id TEXT, url TEXT, ts TIMESTAMPTZ);

CREATE TABLE domains (name TEXT PRIMARY KEY, account_id TEXT, dkim_key BYTEA, verified BOOLEAN);
CREATE TABLE ip_pools (name TEXT PRIMARY KEY, ips INET[], warmup_started DATE);
```
