# Autocomplete — API

## GET /suggest?prefix=ja&k=10&locale=en&userId=u_

```json
{ "suggestions":[{"text":"javascript","score":0.92},{"text":"japan","score":0.88}] }
```

## POST /select
```json
{ "query":"javascript","prefix":"ja","userId":"u_..." }
```
Returns 202; async update.
