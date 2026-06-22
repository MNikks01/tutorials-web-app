# Messenger (Facebook/Instagram)

Same shape as `39-whatsapp` but with stronger features: rich reactions, voice memos, integrations, threads. E2E recently added.

Refer to `39-whatsapp` for the messaging core; this folder documents the differences:

## Differences from WhatsApp

- **Identity by account, not phone number** — multiple accounts per device.
- **Plugin integrations** (bots, payments, games) — adapters per integration.
- **Heavy media** — feed-quality videos, GIFs.
- **Public discoverability** — searchable usernames.

## Core Entities
Same plus:
- **Reaction** (msgId, emoji, userId).
- **Thread** (parent message thread anchor).
- **Bot** (third-party integration with its own auth).

## API additions
- `POST /messages/:id/reactions { emoji }`
- `POST /threads` (reply in thread)
- `POST /bots/messages` (bot send to user)

## Class Diagram (delta)
See [`class-diagram.md`](./class-diagram.md).

## Sequence (delta)
See [`sequence-diagram.md`](./sequence-diagram.md).

## DB extras
```sql
CREATE TABLE reactions (msg_id text, emoji text, user_id text, ts timestamp, PRIMARY KEY ((msg_id), user_id, emoji));
CREATE TABLE bots (id text PRIMARY KEY, name text, webhook_url text);
```

## Capacity, Implementation
See files in this folder; otherwise share with WhatsApp.
