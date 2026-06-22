# Notification System — API

## POST /notifications
```json
{
  "userId":"u_..","templateId":"order_shipped",
  "channels":["EMAIL","PUSH"],"data":{"orderId":"ord_..."},
  "dedupKey":"order_ord_shipped",
  "scheduledAt":null,"priority":"HIGH"
}
```
Headers: `Idempotency-Key`.

## PUT /preferences/:userId
```json
{ "channels":{"EMAIL":{"enabled":true,"categories":["TRANS","PROMO"]}}, "dnd":{"start":"22:00","end":"08:00","tz":"Asia/Kolkata"} }
```

## GET /attempts/:notifId
Status + history.

## POST /webhooks/:provider
Provider callbacks; HMAC verified.
