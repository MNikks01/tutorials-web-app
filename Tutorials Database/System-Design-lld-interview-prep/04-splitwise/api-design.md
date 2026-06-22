# Splitwise — API Design

Base URL: `https://api.splitwise.example.com/v1`
Auth: Bearer JWT. Group ownership enforced per call.

---

## POST /groups
```json
{ "name": "Goa Trip", "currency": "INR", "memberUserIds": ["u1","u2","u3"] }
```
**Response 201** `{ "groupId": "grp_..." }`

---

## GET /groups/:groupId
**Response 200**
```json
{
  "id": "grp_...",
  "name": "Goa Trip",
  "currency": "INR",
  "members": [{ "userId":"u1","name":"Nik","role":"OWNER" }]
}
```

---

## POST /groups/:groupId/expenses

**Request**
```json
{
  "paidByUserId": "u1",
  "totalAmount": 1200,
  "currency": "INR",
  "description": "Dinner",
  "splitType": "EQUAL",
  "participants": [
    { "userId":"u1" }, { "userId":"u2" }, { "userId":"u3" }
  ]
}
```

`splitType=EXACT` requires `share` per participant. `PERCENT` requires `percent`. `SHARES` requires `weight`.

**Headers**: `Idempotency-Key: ...`

**Response 201**
```json
{
  "expenseId":"exp_...",
  "splits":[
    {"userId":"u1","share":400},
    {"userId":"u2","share":400},
    {"userId":"u3","share":400}
  ],
  "balanceDelta": { "u2_u1": 400, "u3_u1": 400 }
}
```

**Errors**
| Code | HTTP |
|---|---|
| `SPLIT_SUM_MISMATCH` | 422 |
| `PARTICIPANT_NOT_IN_GROUP` | 422 |
| `CURRENCY_MISMATCH` | 422 |
| `IDEMPOTENT_REPLAY` | 200 (returns stored response) |

---

## PATCH /expenses/:expenseId

Edit expense (only by payer or group admin). Triggers balance recompute via inverse + new entry.

```json
{ "totalAmount": 1500 }
```

---

## DELETE /expenses/:expenseId

Soft-deletes; inverse balance applied.

---

## POST /groups/:groupId/settlements

```json
{ "fromUserId":"u2", "toUserId":"u1", "amount":400, "currency":"INR", "method":"UPI", "note":"GPay" }
```

**Response 201**
```json
{ "settlementId":"st_...", "updatedBalance": { "u2_u1": 0 } }
```

---

## GET /groups/:groupId/balances

```json
{
  "groupId":"grp_...",
  "balances":[
    {"from":"u2","to":"u1","amount":400,"currency":"INR"},
    {"from":"u3","to":"u1","amount":400,"currency":"INR"}
  ]
}
```

Cached 60s.

---

## GET /users/:userId/balances

Cross-group aggregate balance for the logged-in user.

```json
{
  "userId":"u1",
  "totalOwedToMe": 1200,
  "totalIOwe": 0,
  "currency":"INR",
  "perPair":[
    {"otherUserId":"u2","amount":400},
    {"otherUserId":"u3","amount":400}
  ]
}
```

---

## POST /groups/:groupId/simplify

Returns suggested transfers (read-only computation).

```json
{
  "transfers":[
    {"from":"u3","to":"u1","amount":400,"currency":"INR"},
    {"from":"u2","to":"u1","amount":400,"currency":"INR"}
  ]
}
```

To materialize, call `POST /groups/:id/settlements` for each.

---

## Validation

- `totalAmount > 0`, integer minor units (paise/cents).
- Participants must be group members.
- For `EXACT`: sum of `share` == `totalAmount`.
- For `PERCENT`: sum of `percent` == 100.
- For `SHARES`: all weights > 0.

## Rate Limits

| Endpoint | Limit |
|---|---|
| `POST /expenses` | 10 rps per user |
| `GET /balances` | 30 rps per user |
| `POST /simplify` | 1 rps per user (computation-heavy) |
