# Email Service — API

## POST /v1/emails
```json
{
  "from":"alerts@example.com",
  "to":["user@x.com"],
  "subject":"Hi","html":"<p>...</p>","text":"...",
  "templateId":"welcome","data":{...}
}
```

## GET /v1/emails/:id
Status + events.

## POST /v1/domains
Register domain; returns DNS records to add (DKIM, SPF).

## POST /webhooks/upstream
Bounce / complaint callbacks.

## Rate Limits
- Per account.
- Per IP per minute (warm-up curve).
