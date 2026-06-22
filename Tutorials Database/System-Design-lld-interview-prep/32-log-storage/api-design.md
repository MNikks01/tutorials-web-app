# Log Storage — API

## POST /ingest

```json
{ "events":[{ "service":"app","ts":"...","level":"ERROR","message":"...","fields":{...} }] }
```

## POST /search

```json
{ "service":"app","from":"-7d","to":"now","query":"error AND user_id:42","limit":100,"cursor":"..." }
```

## GET /tail/:service (WebSocket)
Live tail stream.

## POST /alerts
Create pattern alert with throttle.

## Rate Limits
- Ingest: per-source 10MB/s.
- Search: 10 rps/user.
