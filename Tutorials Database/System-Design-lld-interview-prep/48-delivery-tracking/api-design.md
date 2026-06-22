# Tracking — API

## POST /scans
Bulk ingest:
```json
{ "events":[{ "shipmentId":"s_..","externalId":"...","type":"IN_HUB","hubId":"hub_..","ts":"..." }] }
```

## GET /track/:trackingNumber
Returns status, ETA, history.

## POST /webhooks/carrier
External carrier callbacks.
