# WhatsApp — API

## WebSocket /ws

Client → Server:
```json
{"type":"SEND","convId":"c_","ciphertextPerDevice":{"d_1":"...","d_2":"..."},"clientMsgId":"..."}
{"type":"RECEIPT","msgId":"m_","kind":"DELIVERED"}
{"type":"PRESENCE","status":"ONLINE"}
```

Server → Client:
```json
{"type":"DELIVER","msg":{...}}
{"type":"RECEIPT","msgId":"m_","kind":"READ"}
{"type":"PRESENCE","userId":"u_","status":"ONLINE"}
```

## REST endpoints

- `POST /media` → upload, returns mediaUrl.
- `POST /groups` → create.
- `POST /groups/:id/members` → add.
- `GET /history?convId=&beforeSeq=`.

## Validation
- Payload ≤ 64 KB; media ≤ 2 GB.
