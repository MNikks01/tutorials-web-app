# Google Docs — API Design

Base: `https://api.docs.example.com/v1`.

## POST /docs (create)
## GET /docs/:id (load snapshot + version)
## DELETE /docs/:id

## WebSocket /docs/:id/stream

Client → Server:
```json
{ "type":"OP","op":{"type":"INS","offset":5,"text":"X"},"baseVersion":10,"clientOpId":"op_..." }
```
```json
{ "type":"PRESENCE","cursor":24,"selection":[20,28] }
```

Server → Client:
```json
{ "type":"ACK","clientOpId":"op_...","newVersion":11,"transformedOp": {...} }
{ "type":"REMOTE_OP","op":{...},"version":12,"authorId":"u_..." }
{ "type":"PRESENCE","userId":"u_..","cursor":24,"name":"Nik","color":"#ff8800" }
```

## POST /docs/:id/comments
## POST /docs/:id/suggestions
## GET /docs/:id/versions (list snapshots)
## POST /docs/:id/restore { version }

## POST /docs/:id/permissions

```json
{ "userId":"u_..","role":"EDITOR" }
```

## Validation
- baseVersion ≤ current.
- Op offset within bounds.
