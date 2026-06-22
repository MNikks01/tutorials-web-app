# WhatsApp — DB

Cassandra/ScyllaDB ideal for write-heavy ordered storage.

```cql
CREATE TABLE messages (
  conv_id text, seq bigint,
  sender_id text, sent_at timestamp,
  ciphertext_by_device map<text, blob>,
  media_url text,
  PRIMARY KEY ((conv_id), seq)
) WITH CLUSTERING ORDER BY (seq DESC);

CREATE TABLE receipts (
  msg_id text, device_id text, kind text, ts timestamp,
  PRIMARY KEY ((msg_id), device_id, kind)
);

CREATE TABLE conv_members (conv_id text, user_id text, role text, PRIMARY KEY ((conv_id), user_id));
CREATE TABLE user_devices (user_id text, device_id text, public_key blob, PRIMARY KEY ((user_id), device_id));
```

PG for users + groups metadata.
