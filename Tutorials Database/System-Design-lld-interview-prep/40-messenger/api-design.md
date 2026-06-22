# Messenger — API (delta over WhatsApp)

## POST /messages/:id/reactions
```json
{ "emoji":"👍" }
```

## DELETE /messages/:id/reactions/:emoji

## POST /threads
```json
{ "parentMessageId":"m_..","ciphertextPerDevice":{...} }
```

## POST /bots/:id/messages
Bot SDK auth via signing key.

## Validation
Bot webhook signatures (HMAC).
