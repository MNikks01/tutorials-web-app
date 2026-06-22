# Messenger — DB

Reuse `39-whatsapp` schemas + add:

```cql
CREATE TABLE reactions (msg_id text, emoji text, user_id text, ts timestamp, PRIMARY KEY ((msg_id), user_id, emoji));
CREATE TABLE threads (parent_msg_id text, reply_seq bigint, reply_msg_id text, PRIMARY KEY ((parent_msg_id), reply_seq));
CREATE TABLE bots (id text PRIMARY KEY, name text, webhook_url text, signing_key blob);
```
